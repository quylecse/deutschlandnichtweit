import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CtestRepository, type DbAttemptRow } from './ctest.repository.js';
import type { SubmitAttemptDto } from './dto/submit-attempt.dto.js';
import type { StartPracticeDto } from './dto/start-practice.dto.js';
import type { CheckPracticeTextDto } from './dto/check-practice-text.dto.js';
import type {
  AttemptHistoryItem,
  ClientExamText,
  ComparisonMetrics,
  ExamProfile,
  ExamSetSummary,
  ExamSetTopicTag,
  ExamStartResponse,
  GapCheckResult,
  InternalExamSet,
  InternalExercise,
  PracticeFilterSummary,
  SubmitAttemptResponse,
  TextGradeResult,
  UserCtestOverview,
} from './types/ctest.interface.js';
import {
  buildSafeSegments,
  buildUserWatermark,
  calculateGermanGrade,
  normalizeGermanAnswer,
  obfuscatePayload,
} from './utils/ctest-crypto.util.js';

@Injectable()
export class CtestService {
  // Giới hạn tốc độ lấy đề theo tài khoản để chống quét hàng loạt (20 lượt / 10 phút)
  private readonly fetchWindowMs = 10 * 60 * 1000;
  private readonly maxFetchesPerWindow = 20;
  private readonly userFetchTimestamps = new Map<string, number[]>();

  // Phiên luyện tập trộn ngẫu nhiên theo user (TTL 4 giờ)
  private readonly practiceTtlMs = 4 * 60 * 60 * 1000;
  private readonly practiceSessions = new Map<
    string,
    {
      userId: string;
      set: InternalExamSet;
      createdAt: number;
    }
  >();

  constructor(private readonly repository: CtestRepository) {}

  private prunePracticeSessions(): void {
    const now = Date.now();
    for (const [id, session] of this.practiceSessions.entries()) {
      if (now - session.createdAt > this.practiceTtlMs) {
        this.practiceSessions.delete(id);
      }
    }
  }

  private enforceFetchRateLimit(userId: string): void {
    const now = Date.now();
    const history = (this.userFetchTimestamps.get(userId) ?? []).filter(
      (ts) => now - ts < this.fetchWindowMs,
    );

    if (history.length >= this.maxFetchesPerWindow) {
      throw new HttpException(
        'CTEST_RATE_LIMIT_EXCEEDED',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    history.push(now);
    this.userFetchTimestamps.set(userId, history);
  }

  private extractTopicTags(set: InternalExamSet): ExamSetTopicTag[] {
    const seen = new Set<string>();
    const tags: ExamSetTopicTag[] = [];
    for (const ex of set.exercises) {
      if (seen.has(ex.topicSlug)) continue;
      seen.add(ex.topicSlug);
      tags.push({
        slug: ex.topicSlug,
        nameDe: ex.topicNameDe,
        nameVi: ex.topicNameVi,
      });
    }
    return tags;
  }

  private toPublicSetMeta(
    set: InternalExamSet,
  ): Omit<ExamSetSummary, 'userProgress' | 'community'> {
    return {
      id: set.id,
      code: set.code,
      title: set.title,
      subtitle: set.subtitle,
      profile: set.profile,
      profileLabel: set.profileLabel,
      targetSchools: set.targetSchools,
      level: set.level,
      difficulty: set.difficulty,
      totalGaps: set.totalGaps,
      textCount: set.textCount,
      timeLimitMinutes: set.timeLimitMinutes,
      passThresholdPercent: set.passThresholdPercent,
      topics: this.extractTopicTags(set),
    };
  }

  async getExamCatalog(
    userId: string,
    profile?: ExamProfile,
  ): Promise<ExamSetSummary[]> {
    const [sets, userAttempts, communityMap] = await Promise.all([
      this.repository.getExamSets(),
      this.repository.getUserAttempts(userId, 200),
      this.repository.getAllCommunityStatsBySet(),
    ]);

    const userBySet = new Map<string, DbAttemptRow[]>();
    for (const att of userAttempts) {
      const list = userBySet.get(att.exam_set_id) ?? [];
      list.push(att);
      userBySet.set(att.exam_set_id, list);
    }

    const filtered = profile
      ? sets.filter((s) => s.profile === profile)
      : sets;

    return filtered.map((set) => {
      const attempts = userBySet.get(set.id) ?? [];
      const bestScore =
        attempts.length > 0
          ? Math.max(...attempts.map((a) => a.score_percent))
          : null;
      const last = attempts[0] ?? null;
      const comm = communityMap.get(set.id);

      return {
        ...this.toPublicSetMeta(set),
        userProgress: {
          attemptCount: attempts.length,
          bestScorePercent: bestScore,
          lastScorePercent: last ? last.score_percent : null,
          lastPassed: last ? last.passed : null,
          lastAttemptAt: last ? last.created_at : null,
        },
        community: {
          totalAttempts: comm?.totalAttempts ?? 0,
          averageScorePercent: comm?.averageScorePercent ?? null,
          averageDurationSeconds: comm?.averageDurationSeconds ?? null,
        },
      };
    });
  }

  async startExamSet(
    userId: string,
    email: string,
    setId: string,
  ): Promise<ExamStartResponse> {
    this.enforceFetchRateLimit(userId);

    const set = await this.repository.getExamSetById(setId);
    if (!set) {
      throw new NotFoundException('EXAM_SET_NOT_FOUND');
    }

    const clientTexts: ClientExamText[] = set.exercises.map((ex, idx) => ({
      textIndex: idx + 1,
      label: `Text ${idx + 1}`,
      topicNameDe: ex.topicNameDe,
      topicNameVi: ex.topicNameVi,
      gapCount: ex.gapCount,
      segments: buildSafeSegments(ex.maskedBody, ex.gaps),
    }));

    const { nonce, payload } = obfuscatePayload(clientTexts);

    return {
      set: this.toPublicSetMeta(set),
      startedAt: new Date().toISOString(),
      watermark: buildUserWatermark(email, userId),
      nonce,
      payload,
    };
  }

  async getPracticeFilters(): Promise<PracticeFilterSummary> {
    const exercises = await this.repository.getAllExercises();
    const topicMap = new Map<
      string,
      { slug: string; nameDe: string; nameVi: string; count: number }
    >();
    const diffMap = new Map<number, number>();

    for (const ex of exercises) {
      const existing = topicMap.get(ex.topicSlug);
      if (existing) {
        existing.count += 1;
      } else {
        topicMap.set(ex.topicSlug, {
          slug: ex.topicSlug,
          nameDe: ex.topicNameDe,
          nameVi: ex.topicNameVi,
          count: 1,
        });
      }
      diffMap.set(ex.difficulty, (diffMap.get(ex.difficulty) ?? 0) + 1);
    }

    return {
      totalExercises: exercises.length,
      topics: Array.from(topicMap.values()).sort((a, b) => b.count - a.count),
      difficulties: [1, 2, 3, 4, 5].map((level) => ({
        level,
        count: diffMap.get(level) ?? 0,
      })),
    };
  }

  async startRandomPractice(
    userId: string,
    email: string,
    dto: StartPracticeDto,
  ): Promise<ExamStartResponse> {
    this.enforceFetchRateLimit(userId);
    this.prunePracticeSessions();

    const all = await this.repository.getAllExercises();
    let pool = all;

    if (dto.topicSlug) {
      pool = pool.filter((e) => e.topicSlug === dto.topicSlug);
    }
    if (dto.minDifficulty !== undefined) {
      pool = pool.filter((e) => e.difficulty >= dto.minDifficulty!);
    }
    if (dto.maxDifficulty !== undefined) {
      pool = pool.filter((e) => e.difficulty <= dto.maxDifficulty!);
    }

    if (pool.length === 0) {
      throw new BadRequestException('NO_MATCHING_EXERCISES');
    }

    // Fisher-Yates shuffle
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const desiredCount = dto.count ?? 2;
    const picked: InternalExercise[] = shuffled.slice(
      0,
      Math.min(desiredCount, shuffled.length),
    );

    const practiceId = `prc-${randomUUID().slice(0, 8)}`;
    const totalGaps = picked.reduce((s, e) => s + e.gapCount, 0);
    const avgDiff =
      Math.round(
        (picked.reduce((s, e) => s + e.difficulty, 0) / picked.length) * 10,
      ) / 10;
    const estMinutes = Math.max(5, Math.ceil(totalGaps / 4));

    const ephemeralSet: InternalExamSet = {
      id: practiceId,
      code: 'LUYỆN TẬP',
      title: `LUYỆN TẬP · ${picked.length} ĐOẠN`,
      subtitle: '',
      profile: 'practice',
      profileLabel: 'Luyện tập',
      targetSchools: [],
      level: picked[0].level,
      difficulty: avgDiff,
      totalGaps,
      textCount: picked.length,
      timeLimitMinutes: estMinutes,
      passThresholdPercent: 60,
      exercises: picked,
    };

    this.practiceSessions.set(practiceId, {
      userId,
      set: ephemeralSet,
      createdAt: Date.now(),
    });

    const clientTexts: ClientExamText[] = picked.map((ex, idx) => ({
      textIndex: idx + 1,
      label: `Text ${idx + 1}`,
      topicNameDe: ex.topicNameDe,
      topicNameVi: ex.topicNameVi,
      gapCount: ex.gapCount,
      segments: buildSafeSegments(ex.maskedBody, ex.gaps),
    }));

    const { nonce, payload } = obfuscatePayload(clientTexts);

    return {
      set: this.toPublicSetMeta(ephemeralSet),
      startedAt: new Date().toISOString(),
      watermark: buildUserWatermark(email, userId),
      nonce,
      payload,
    };
  }

  async checkPracticeText(
    userId: string,
    practiceId: string,
    dto: CheckPracticeTextDto,
  ): Promise<{
    textIndex: number;
    totalGaps: number;
    correctGaps: number;
    scorePercent: number;
    rows: GapCheckResult[];
  }> {
    const session = this.practiceSessions.get(practiceId);
    if (!session || session.userId !== userId) {
      throw new NotFoundException('PRACTICE_SESSION_EXPIRED');
    }

    const ex = session.set.exercises[dto.textIndex - 1];
    if (!ex) {
      throw new NotFoundException('TEXT_NOT_FOUND');
    }

    let correctGaps = 0;
    const rows: GapCheckResult[] = ex.gaps.map((gap) => {
      const rawGiven = dto.answers[String(gap.order)] ?? '';
      const given = typeof rawGiven === 'string' ? rawGiven.trim() : '';
      const correct =
        normalizeGermanAnswer(given) === normalizeGermanAnswer(gap.answer);
      if (correct) correctGaps += 1;
      return {
        order: gap.order,
        prefix: gap.prefix,
        given,
        expected: gap.answer,
        word: gap.word,
        correct,
      };
    });

    const totalGaps = ex.gaps.length;
    const scorePercent =
      totalGaps === 0 ? 0 : Math.round((correctGaps / totalGaps) * 1000) / 10;

    return {
      textIndex: dto.textIndex,
      totalGaps,
      correctGaps,
      scorePercent,
      rows,
    };
  }

  async submitPracticeAttempt(
    userId: string,
    practiceId: string,
    dto: SubmitAttemptDto,
  ): Promise<SubmitAttemptResponse> {
    const session = this.practiceSessions.get(practiceId);
    if (!session || session.userId !== userId) {
      throw new NotFoundException('PRACTICE_SESSION_EXPIRED');
    }

    const res = await this.gradeAndPersistSet(
      userId,
      session.set,
      'practice-mix',
      { ...dto, mode: 'practice' },
    );
    this.practiceSessions.delete(practiceId);
    return res;
  }

  private buildComparisonMetrics(
    set: InternalExamSet,
    scorePercent: number,
    durationSeconds: number,
    previousAttempts: DbAttemptRow[],
    communityStats: {
      totalAttempts: number;
      scores: number[];
      durations: number[];
    },
  ): ComparisonMetrics {
    const prev = previousAttempts[0] ?? null;
    const priorBest =
      previousAttempts.length > 0
        ? Math.max(...previousAttempts.map((a) => a.score_percent))
        : null;
    const isNewRecord = priorBest === null || scorePercent > priorBest;
    const personalBestScore =
      priorBest === null ? scorePercent : Math.max(priorBest, scorePercent);

    // Gộp cả lượt làm hiện tại vào thống kê cộng đồng
    const allScores = [...communityStats.scores, scorePercent];
    const allDurations = [...communityStats.durations, durationSeconds];
    const totalAttempts = allScores.length;
    const avgScore =
      Math.round(
        (allScores.reduce((s, v) => s + v, 0) / Math.max(1, totalAttempts)) *
          10,
      ) / 10;
    const avgDur = Math.round(
      allDurations.reduce((s, v) => s + v, 0) / Math.max(1, totalAttempts),
    );
    const belowOrEqual = allScores.filter((s) => s <= scorePercent).length;
    const percentile = Math.round((belowOrEqual / Math.max(1, totalAttempts)) * 100);

    return {
      passThresholdPercent: set.passThresholdPercent,
      deltaFromPass:
        Math.round((scorePercent - set.passThresholdPercent) * 10) / 10,
      previousAttempt: prev
        ? {
            attemptId: prev.id,
            scorePercent: prev.score_percent,
            durationSeconds: prev.duration_seconds,
            deltaScorePercent:
              Math.round((scorePercent - prev.score_percent) * 10) / 10,
            deltaDurationSeconds: durationSeconds - prev.duration_seconds,
            createdAt: prev.created_at,
          }
        : null,
      personalBest: {
        scorePercent: personalBestScore,
        isNewRecord,
      },
      community: {
        totalAttempts,
        averageScorePercent: avgScore,
        averageDurationSeconds: avgDur,
        percentile,
      },
    };
  }

  async submitAttempt(
    userId: string,
    setId: string,
    dto: SubmitAttemptDto,
  ): Promise<SubmitAttemptResponse> {
    const set = await this.repository.getExamSetById(setId);
    if (!set) {
      throw new NotFoundException('EXAM_SET_NOT_FOUND');
    }

    return await this.gradeAndPersistSet(userId, set, set.id, dto);
  }

  private async gradeAndPersistSet(
    userId: string,
    set: InternalExamSet,
    persistedSetId: string,
    dto: SubmitAttemptDto,
  ): Promise<SubmitAttemptResponse> {
    const [previousAttempts, communityStats] = await Promise.all([
      this.repository.getUserAttemptsForSet(userId, persistedSetId),
      this.repository.getCommunityStatsForSet(persistedSetId),
    ]);

    let totalGaps = 0;
    let totalCorrect = 0;
    const textResults: TextGradeResult[] = [];

    set.exercises.forEach((ex, idx) => {
      const textIndex = idx + 1;
      const submittedForText = dto.answers[String(textIndex)] ?? {};
      const rows: GapCheckResult[] = [];
      const resultMap = new Map<number, GapCheckResult>();

      let textCorrect = 0;
      for (const gap of ex.gaps) {
        const rawGiven = submittedForText[String(gap.order)] ?? '';
        const given = typeof rawGiven === 'string' ? rawGiven.trim() : '';
        const isCorrect =
          normalizeGermanAnswer(given) === normalizeGermanAnswer(gap.answer);

        if (isCorrect) textCorrect += 1;

        const row: GapCheckResult = {
          order: gap.order,
          prefix: gap.prefix,
          given,
          expected: gap.answer,
          word: gap.word,
          correct: isCorrect,
        };
        rows.push(row);
        resultMap.set(gap.order, row);
      }

      totalGaps += ex.gaps.length;
      totalCorrect += textCorrect;

      // Xây dựng segments review kèm đáp án cho phần so sánh chi tiết
      const reviewSegments: TextGradeResult['segments'] = [];
      const re = /\{\{(\d+)\}\}/g;
      let last = 0;
      let match: RegExpExecArray | null;
      while ((match = re.exec(ex.maskedBody))) {
        if (match.index > last) {
          reviewSegments.push({
            type: 'text',
            value: ex.maskedBody.slice(last, match.index),
          });
        }
        const ord = Number(match[1]);
        const graded = resultMap.get(ord);
        if (graded) {
          reviewSegments.push({
            type: 'gap',
            order: graded.order,
            prefix: graded.prefix,
            given: graded.given,
            expected: graded.expected,
            word: graded.word,
            correct: graded.correct,
          });
        }
        last = match.index + match[0].length;
      }
      if (last < ex.maskedBody.length) {
        reviewSegments.push({
          type: 'text',
          value: ex.maskedBody.slice(last),
        });
      }

      textResults.push({
        textIndex,
        label: `Text ${textIndex}`,
        topicNameDe: ex.topicNameDe,
        topicNameVi: ex.topicNameVi,
        totalGaps: ex.gaps.length,
        correctGaps: textCorrect,
        scorePercent:
          ex.gaps.length === 0
            ? 0
            : Math.round((textCorrect / ex.gaps.length) * 1000) / 10,
        segments: reviewSegments,
        rows,
      });
    });

    const scorePercent =
      totalGaps === 0
        ? 0
        : Math.round((totalCorrect / totalGaps) * 1000) / 10;
    const germanGrade = calculateGermanGrade(
      scorePercent,
      set.passThresholdPercent,
    );
    const passed = scorePercent >= set.passThresholdPercent;
    const timeLimitSeconds = set.timeLimitMinutes * 60;

    const comparison = this.buildComparisonMetrics(
      set,
      scorePercent,
      dto.durationSeconds,
      previousAttempts,
      communityStats,
    );

    const saved = await this.repository.createAttempt({
      user_id: userId,
      exam_set_id: persistedSetId,
      exam_profile: set.profile,
      mode: dto.mode,
      total_gaps: totalGaps,
      correct_gaps: totalCorrect,
      score_percent: scorePercent,
      german_grade: germanGrade,
      passed,
      duration_seconds: dto.durationSeconds,
      time_limit_seconds: timeLimitSeconds,
      text_results: textResults,
    });

    return {
      attemptId: saved.id,
      examSetId: persistedSetId,
      examSetTitle: set.title,
      examSetCode: set.code,
      examProfile: set.profile,
      mode: dto.mode,
      totalGaps,
      correctGaps: totalCorrect,
      wrongGaps: totalGaps - totalCorrect,
      scorePercent,
      germanGrade,
      passed,
      durationSeconds: dto.durationSeconds,
      timeLimitSeconds,
      createdAt: saved.created_at,
      comparison,
      textResults,
    };
  }

  async getUserOverview(userId: string): Promise<UserCtestOverview> {
    const [sets, attempts] = await Promise.all([
      this.repository.getExamSets(),
      this.repository.getUserAttempts(userId, 50),
    ]);

    const setMap = new Map(sets.map((s) => [s.id, s]));
    const uniqueSets = new Set(attempts.map((a) => a.exam_set_id));
    const passedCount = attempts.filter((a) => a.passed).length;
    const avgScore =
      attempts.length === 0
        ? 0
        : Math.round(
            (attempts.reduce((sum, a) => sum + a.score_percent, 0) /
              attempts.length) *
              10,
          ) / 10;
    const bestGrade =
      attempts.length === 0
        ? null
        : Math.min(...attempts.map((a) => a.german_grade));

    const historyItems: AttemptHistoryItem[] = attempts.map((a) => {
      const set = setMap.get(a.exam_set_id);
      const isPracticeMix = a.exam_set_id === 'practice-mix';
      return {
        id: a.id,
        examSetId: a.exam_set_id,
        examSetCode: isPracticeMix
          ? 'LUYỆN TẬP'
          : (set?.code ?? a.exam_set_id.toUpperCase()),
        examSetTitle: isPracticeMix
          ? 'LUYỆN TẬP'
          : (set?.title ?? a.exam_set_id.toUpperCase()),
        examProfile: a.exam_profile,
        mode: a.mode,
        totalGaps: a.total_gaps,
        correctGaps: a.correct_gaps,
        scorePercent: a.score_percent,
        germanGrade: a.german_grade,
        passed: a.passed,
        durationSeconds: a.duration_seconds,
        timeLimitSeconds: a.time_limit_seconds,
        createdAt: a.created_at,
      };
    });

    return {
      totalAttempts: attempts.length,
      uniqueSetsCompleted: uniqueSets.size,
      passRatePercent:
        attempts.length === 0
          ? 0
          : Math.round((passedCount / attempts.length) * 100),
      averageScorePercent: avgScore,
      bestGermanGrade: bestGrade,
      attempts: historyItems,
    };
  }

  async getAttemptDetail(
    userId: string,
    attemptId: string,
  ): Promise<SubmitAttemptResponse> {
    const attempt = await this.repository.getAttemptById(attemptId, userId);
    if (!attempt) {
      throw new NotFoundException('ATTEMPT_NOT_FOUND');
    }

    const set = await this.repository.getExamSetById(attempt.exam_set_id);
    const effectiveSet: InternalExamSet = set ?? {
      id: attempt.exam_set_id,
      code:
        attempt.exam_set_id === 'practice-mix'
          ? 'LUYỆN TẬP'
          : attempt.exam_set_id.toUpperCase(),
      title:
        attempt.exam_set_id === 'practice-mix'
          ? 'LUYỆN TẬP'
          : attempt.exam_set_id.toUpperCase(),
      subtitle: '',
      profile: attempt.exam_profile,
      profileLabel: 'Luyện tập',
      targetSchools: [],
      level: 'B1',
      difficulty: 3,
      totalGaps: attempt.total_gaps,
      textCount: attempt.text_results?.length ?? 1,
      timeLimitMinutes: Math.max(1, Math.round(attempt.time_limit_seconds / 60)),
      passThresholdPercent: 60,
      exercises: [],
    };

    const [allUserSetAttempts, communityStats] = await Promise.all([
      this.repository.getUserAttemptsForSet(userId, attempt.exam_set_id),
      this.repository.getCommunityStatsForSet(attempt.exam_set_id),
    ]);

    const priorAttempts = allUserSetAttempts.filter(
      (a) => a.id !== attempt.id && a.created_at < attempt.created_at,
    );

    const comparison = this.buildComparisonMetrics(
      effectiveSet,
      attempt.score_percent,
      attempt.duration_seconds,
      priorAttempts,
      communityStats,
    );

    return {
      attemptId: attempt.id,
      examSetId: effectiveSet.id,
      examSetTitle: effectiveSet.title,
      examSetCode: effectiveSet.code,
      examProfile: effectiveSet.profile,
      mode: attempt.mode,
      totalGaps: attempt.total_gaps,
      correctGaps: attempt.correct_gaps,
      wrongGaps: attempt.total_gaps - attempt.correct_gaps,
      scorePercent: attempt.score_percent,
      germanGrade: attempt.german_grade,
      passed: attempt.passed,
      durationSeconds: attempt.duration_seconds,
      timeLimitSeconds: attempt.time_limit_seconds,
      createdAt: attempt.created_at,
      comparison,
      textResults: attempt.text_results ?? [],
    };
  }
}
