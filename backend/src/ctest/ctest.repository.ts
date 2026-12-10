import { Injectable, Logger } from '@nestjs/common';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { SupabaseService } from '../supabase/supabase.service.js';
import type {
  AttemptMode,
  ExamProfile,
  InternalExamSet,
  InternalExercise,
  InternalGap,
  QuizLevel,
  TextGradeResult,
} from './types/ctest.interface.js';

export interface DbAttemptRow {
  id: string;
  user_id: string;
  exam_set_id: string;
  exam_profile: ExamProfile;
  mode: AttemptMode;
  total_gaps: number;
  correct_gaps: number;
  score_percent: number;
  german_grade: number;
  passed: boolean;
  duration_seconds: number;
  time_limit_seconds: number;
  text_results: TextGradeResult[];
  created_at: string;
}

interface JsonDatasetFile {
  exercises: Array<{
    id: string;
    book: number;
    source_no: number;
    title: string;
    chapter: number;
    level: QuizLevel;
    difficulty: number;
    topic: string;
    topic_name_de: string;
    topic_name_vi: string;
    word_count: number;
    gap_count: number;
    est_minutes: number;
    masked_text: string;
    gaps: Array<{
      order: number;
      prefix: string;
      answer: string;
      word: string;
    }>;
  }>;
}

@Injectable()
export class CtestRepository {
  private readonly logger = new Logger(CtestRepository.name);
  private cachedExercises: InternalExercise[] | null = null;
  private cachedSets: InternalExamSet[] | null = null;
  private cachedSetMap: Map<string, InternalExamSet> | null = null;
  private cacheLoadedAt = 0;
  private readonly CACHE_TTL_MS = 15 * 60 * 1000;

  // Fallback bộ nhớ tạm khi môi trường dev chưa chạy migration ctest_attempts
  private readonly memoryAttempts: DbAttemptRow[] = [];

  constructor(private readonly supabase: SupabaseService) {}

  async getAllExercises(): Promise<InternalExercise[]> {
    await this.getExamSets();
    return this.cachedExercises ?? [];
  }

  async getExamSets(): Promise<InternalExamSet[]> {
    const now = Date.now();
    if (this.cachedSets && now - this.cacheLoadedAt < this.CACHE_TTL_MS) {
      return this.cachedSets;
    }

    let exercises = await this.loadExercisesFromSupabase();
    if (exercises.length === 0) {
      this.logger.warn(
        'Bảng quiz_exercises trên Supabase chưa có dữ liệu. Đang tải dữ liệu dự phòng từ mzl-quiz-data/data/exercises.json.',
      );
      exercises = this.loadExercisesFromLocalJson();
    }

    const sets = this.buildStudienkollegExamSets(exercises);
    this.cachedExercises = exercises;
    this.cachedSets = sets;
    this.cachedSetMap = new Map(sets.map((s) => [s.id, s]));
    this.cacheLoadedAt = now;
    return sets;
  }

  async getExamSetById(setId: string): Promise<InternalExamSet | null> {
    await this.getExamSets();
    return this.cachedSetMap?.get(setId) ?? null;
  }

  // ============================================================================
  // 1. LOAD DATASET (SUPABASE PRIMARY + LOCAL JSON FALLBACK)
  // ============================================================================

  private async loadExercisesFromSupabase(): Promise<InternalExercise[]> {
    try {
      const [topicsRes, exercisesRes] = await Promise.all([
        this.supabase.client
          .from('quiz_topics')
          .select('slug, name_de, name_vi'),
        this.supabase.client
          .from('quiz_exercises')
          .select(
            'id, book, source_no, title, chapter, level, difficulty, topic_slug, word_count, gap_count, est_minutes, masked_body',
          )
          .order('book', { ascending: true })
          .order('source_no', { ascending: true }),
      ]);

      if (topicsRes.error || exercisesRes.error || !exercisesRes.data?.length) {
        return [];
      }

      const topicMap = new Map<string, { nameDe: string; nameVi: string }>();
      for (const t of topicsRes.data ?? []) {
        topicMap.set(t.slug, { nameDe: t.name_de, nameVi: t.name_vi });
      }

      // Phân trang đọc toàn bộ quiz_gaps (Supabase giới hạn mặc định 1000 dòng/lần)
      const gapMap = new Map<string, InternalGap[]>();
      const pageSize = 1000;
      let from = 0;

      while (true) {
        const { data: gapRows, error: gapError } = await this.supabase.client
          .from('quiz_gaps')
          .select('exercise_id, ord, prefix, answer, word')
          .order('exercise_id', { ascending: true })
          .order('ord', { ascending: true })
          .range(from, from + pageSize - 1);

        if (gapError) {
          this.logger.error(`Lỗi tải quiz_gaps: ${gapError.message}`);
          return [];
        }

        if (!gapRows || gapRows.length === 0) break;

        for (const row of gapRows) {
          const list = gapMap.get(row.exercise_id) ?? [];
          list.push({
            order: row.ord,
            prefix: row.prefix,
            answer: row.answer,
            word: row.word,
          });
          gapMap.set(row.exercise_id, list);
        }

        if (gapRows.length < pageSize) break;
        from += pageSize;
      }

      const result: InternalExercise[] = [];
      for (const ex of exercisesRes.data) {
        const gaps = gapMap.get(ex.id) ?? [];
        if (gaps.length === 0) continue;
        const topic = topicMap.get(ex.topic_slug) ?? {
          nameDe: ex.topic_slug,
          nameVi: ex.topic_slug,
        };
        result.push({
          id: ex.id,
          book: ex.book,
          sourceNo: ex.source_no,
          title: ex.title,
          chapter: ex.chapter,
          level: ex.level as QuizLevel,
          difficulty: ex.difficulty,
          topicSlug: ex.topic_slug,
          topicNameDe: topic.nameDe,
          topicNameVi: topic.nameVi,
          wordCount: ex.word_count,
          gapCount: ex.gap_count,
          estMinutes: ex.est_minutes,
          maskedBody: ex.masked_body,
          gaps,
        });
      }

      this.logger.log(
        `Đã tải ${result.length} bài C-Test từ Supabase.`,
      );
      return result;
    } catch (err) {
      this.logger.warn(
        `Không thể đọc bảng quiz_exercises từ Supabase: ${err instanceof Error ? err.message : String(err)}`,
      );
      return [];
    }
  }

  private loadExercisesFromLocalJson(): InternalExercise[] {
    const candidates = [
      resolve(process.cwd(), '..', 'mzl-quiz-data', 'data', 'exercises.json'),
      resolve(process.cwd(), 'mzl-quiz-data', 'data', 'exercises.json'),
    ];

    const filePath = candidates.find((p) => existsSync(p));
    if (!filePath) {
      this.logger.error(
        'Không tìm thấy dữ liệu mzl-quiz-data/data/exercises.json và bảng Supabase cũng trống.',
      );
      return [];
    }

    const raw = readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as JsonDatasetFile;

    return parsed.exercises.map((ex) => ({
      id: ex.id,
      book: ex.book,
      sourceNo: ex.source_no,
      title: ex.title,
      chapter: ex.chapter,
      level: ex.level,
      difficulty: ex.difficulty,
      topicSlug: ex.topic,
      topicNameDe: ex.topic_name_de,
      topicNameVi: ex.topic_name_vi,
      wordCount: ex.word_count,
      gapCount: ex.gap_count,
      estMinutes: ex.est_minutes,
      maskedBody: ex.masked_text,
      gaps: ex.gaps.map((g) => ({
        order: g.order,
        prefix: g.prefix,
        answer: g.answer,
        word: g.word,
      })),
    }));
  }

  // ============================================================================
  // 2. XÂY DỰNG BỘ ĐỀ CHUẨN STUDIENKOLLEG (ĐA DẠNG CHỦ ĐỀ, ẨN NGUỒN SÁCH)
  // ============================================================================

  private groupByDiverseTopics(
    pool: InternalExercise[],
    groupSize: number,
    maxGroups?: number,
  ): InternalExercise[][] {
    const remaining = [...pool];
    const groups: InternalExercise[][] = [];

    while (
      remaining.length >= groupSize &&
      (!maxGroups || groups.length < maxGroups)
    ) {
      const group: InternalExercise[] = [];
      const usedTopics = new Set<string>();

      for (let slot = 0; slot < groupSize; slot++) {
        let pickIdx = remaining.findIndex((item) => !usedTopics.has(item.topicSlug));
        if (pickIdx === -1) pickIdx = 0;
        const [picked] = remaining.splice(pickIdx, 1);
        group.push(picked);
        usedTopics.add(picked.topicSlug);
      }

      groups.push(group);
    }

    return groups;
  }

  private buildStudienkollegExamSets(
    exercises: InternalExercise[],
  ): InternalExamSet[] {
    const sets: InternalExamSet[] = [];

    const avgDifficulty = (items: InternalExercise[]): number => {
      const sum = items.reduce((acc, x) => acc + x.difficulty, 0);
      return Math.round((sum / Math.max(1, items.length)) * 10) / 10;
    };

    const pad2 = (n: number) => String(n).padStart(2, '0');

    const b1Pool25 = exercises.filter(
      (e) => e.level === 'B1' && e.gapCount === 25,
    );
    const b2Pool50 = exercises.filter(
      (e) => e.level === 'B2' && e.gapCount === 50,
    );
    const c1Pool25 = exercises.filter(
      (e) => e.level === 'C1' && e.gapCount === 25,
    );

    // 1. STK Hannover · Hamburg · Kassel · Nordhausen · Bochum
    // Chuẩn C-Test 4 đoạn × 25 lỗ = 100 lỗ · 25 phút · B1–B2 · Đạt ≥ 60%
    const hanGroups = this.groupByDiverseTopics(b1Pool25, 4);
    hanGroups.forEach((group, idx) => {
      const num = pad2(idx + 1);
      const sorted = [...group].sort((a, b) => a.difficulty - b.difficulty);
      sets.push({
        id: `han-${num}`,
        code: `HAN-${num}`,
        title: `HAN-${num}`,
        subtitle: '',
        profile: 'hannover_4x25',
        profileLabel: '4×25 · 25 phút · B1–B2',
        targetSchools: [
          'STK Hannover',
          'STK Hamburg',
          'STK Kassel',
          'STK Nordhausen',
          'STK Bochum',
        ],
        level: 'B1',
        difficulty: avgDifficulty(sorted),
        totalGaps: sorted.reduce((s, e) => s + e.gapCount, 0),
        textCount: sorted.length,
        timeLimitMinutes: 25,
        passThresholdPercent: 60,
        exercises: sorted,
      });
    });

    // 2. STK Frankfurt (Goethe-Uni) · onSET-Style
    // 5 đoạn × 25 lỗ = 125 lỗ · 25 phút (5 phút/đoạn) · Độ khó tăng dần B1 → C1 · Đạt ≥ 60%
    const b1Easy25 = [...b1Pool25].sort((a, b) => a.difficulty - b.difficulty);
    const ffmCount = Math.min(
      Math.floor(b1Easy25.length / 3),
      Math.floor(c1Pool25.length / 2),
      14,
    );
    const b1Rem = [...b1Easy25];
    const c1Rem = [...c1Pool25];
    for (let i = 0; i < ffmCount; i++) {
      const usedTopics = new Set<string>();
      const pick = (arr: InternalExercise[]) => {
        let idx = arr.findIndex((x) => !usedTopics.has(x.topicSlug));
        if (idx === -1) idx = 0;
        const [item] = arr.splice(idx, 1);
        usedTopics.add(item.topicSlug);
        return item;
      };
      const group = [
        pick(b1Rem),
        pick(b1Rem),
        pick(b1Rem),
        pick(c1Rem),
        pick(c1Rem),
      ].sort((a, b) => a.difficulty - b.difficulty);
      const num = pad2(i + 1);
      sets.push({
        id: `ffm-${num}`,
        code: `FFM-${num}`,
        title: `FFM-${num}`,
        subtitle: '',
        profile: 'frankfurt_5x25',
        profileLabel: '5×25 · 25 phút · B1→C1',
        targetSchools: ['STK Frankfurt (Goethe-Uni)', 'Chuẩn onSET'],
        level: 'B2',
        difficulty: avgDifficulty(group),
        totalGaps: group.reduce((s, e) => s + e.gapCount, 0),
        textCount: group.length,
        timeLimitMinutes: 25,
        passThresholdPercent: 60,
        exercises: group,
      });
    }

    // 3. STK München · STK Heidelberg · STK Mittelhessen (Marburg)
    // 3 đoạn × 25 lỗ = 75 lỗ · 20 phút · B2–C1 · Đạt ≥ 65%
    const mucGroups = this.groupByDiverseTopics(c1Pool25, 3);
    mucGroups.forEach((group, idx) => {
      const num = pad2(idx + 1);
      sets.push({
        id: `muc-${num}`,
        code: `MUC-${num}`,
        title: `MUC-${num}`,
        subtitle: '',
        profile: 'muenchen_3x25',
        profileLabel: '3×25 · 20 phút · B2–C1',
        targetSchools: [
          'STK München',
          'STK Heidelberg',
          'STK Mittelhessen (Marburg)',
        ],
        level: 'C1',
        difficulty: avgDifficulty(group),
        totalGaps: group.reduce((s, e) => s + e.gapCount, 0),
        textCount: group.length,
        timeLimitMinutes: 20,
        passThresholdPercent: 65,
        exercises: group,
      });
    });

    // 4. STK Leipzig · STK Halle · KIT Karlsruhe · TU Berlin
    // 2 đoạn dài học thuật × 50 lỗ = 100 lỗ · 25 phút · B2 · Đạt ≥ 60%
    const leiGroups = this.groupByDiverseTopics(b2Pool50, 2, 20);
    leiGroups.forEach((group, idx) => {
      const num = pad2(idx + 1);
      sets.push({
        id: `lei-${num}`,
        code: `LEI-${num}`,
        title: `LEI-${num}`,
        subtitle: '',
        profile: 'leipzig_2x50',
        profileLabel: '2×50 · 25 phút · B2',
        targetSchools: [
          'STK Leipzig',
          'STK Halle',
          'KIT Karlsruhe',
          'TU Berlin',
        ],
        level: 'B2',
        difficulty: avgDifficulty(group),
        totalGaps: group.reduce((s, e) => s + e.gapCount, 0),
        textCount: group.length,
        timeLimitMinutes: 25,
        passThresholdPercent: 60,
        exercises: group,
      });
    });

    return sets;
  }

  // ============================================================================
  // 3. QUẢN LÝ LỊCH SỬ LÀM BÀI (CTEST_ATTEMPTS)
  // ============================================================================

  async createAttempt(
    record: Omit<DbAttemptRow, 'id' | 'created_at'>,
  ): Promise<DbAttemptRow> {
    const { data, error } = await this.supabase.client
      .from('ctest_attempts')
      .insert({
        user_id: record.user_id,
        exam_set_id: record.exam_set_id,
        exam_profile: record.exam_profile,
        mode: record.mode,
        total_gaps: record.total_gaps,
        correct_gaps: record.correct_gaps,
        score_percent: record.score_percent,
        german_grade: record.german_grade,
        passed: record.passed,
        duration_seconds: record.duration_seconds,
        time_limit_seconds: record.time_limit_seconds,
        text_results: record.text_results,
      })
      .select()
      .single();

    if (error || !data) {
      this.logger.warn(
        `Không thể lưu ctest_attempts vào Supabase (${error?.message ?? 'unknown'}). Đang dùng bộ nhớ tạm.`,
      );
      const fallbackRow: DbAttemptRow = {
        ...record,
        id: randomUUID(),
        created_at: new Date().toISOString(),
      };
      this.memoryAttempts.unshift(fallbackRow);
      return fallbackRow;
    }

    return {
      ...data,
      score_percent: Number(data.score_percent),
      german_grade: Number(data.german_grade),
    } as DbAttemptRow;
  }

  async getUserAttempts(userId: string, limit = 50): Promise<DbAttemptRow[]> {
    const { data, error } = await this.supabase.client
      .from('ctest_attempts')
      .select(
        'id, user_id, exam_set_id, exam_profile, mode, total_gaps, correct_gaps, score_percent, german_grade, passed, duration_seconds, time_limit_seconds, text_results, created_at',
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      return this.memoryAttempts
        .filter((a) => a.user_id === userId)
        .slice(0, limit);
    }

    return (data ?? []).map((row) => ({
      ...row,
      score_percent: Number(row.score_percent),
      german_grade: Number(row.german_grade),
    })) as DbAttemptRow[];
  }

  async getUserAttemptsForSet(
    userId: string,
    examSetId: string,
  ): Promise<DbAttemptRow[]> {
    const { data, error } = await this.supabase.client
      .from('ctest_attempts')
      .select(
        'id, user_id, exam_set_id, exam_profile, mode, total_gaps, correct_gaps, score_percent, german_grade, passed, duration_seconds, time_limit_seconds, text_results, created_at',
      )
      .eq('user_id', userId)
      .eq('exam_set_id', examSetId)
      .order('created_at', { ascending: false });

    if (error) {
      return this.memoryAttempts.filter(
        (a) => a.user_id === userId && a.exam_set_id === examSetId,
      );
    }

    return (data ?? []).map((row) => ({
      ...row,
      score_percent: Number(row.score_percent),
      german_grade: Number(row.german_grade),
    })) as DbAttemptRow[];
  }

  async getAttemptById(
    attemptId: string,
    userId: string,
  ): Promise<DbAttemptRow | null> {
    const { data, error } = await this.supabase.client
      .from('ctest_attempts')
      .select(
        'id, user_id, exam_set_id, exam_profile, mode, total_gaps, correct_gaps, score_percent, german_grade, passed, duration_seconds, time_limit_seconds, text_results, created_at',
      )
      .eq('id', attemptId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      return (
        this.memoryAttempts.find(
          (a) => a.id === attemptId && a.user_id === userId,
        ) ?? null
      );
    }

    if (!data) return null;
    return {
      ...data,
      score_percent: Number(data.score_percent),
      german_grade: Number(data.german_grade),
    } as DbAttemptRow;
  }

  async getCommunityStatsForSet(examSetId: string): Promise<{
    totalAttempts: number;
    scores: number[];
    durations: number[];
  }> {
    const { data, error } = await this.supabase.client
      .from('ctest_attempts')
      .select('score_percent, duration_seconds')
      .eq('exam_set_id', examSetId)
      .limit(500);

    const rows = error
      ? this.memoryAttempts.filter((a) => a.exam_set_id === examSetId)
      : (data ?? []);

    return {
      totalAttempts: rows.length,
      scores: rows.map((r) => Number(r.score_percent)),
      durations: rows.map((r) => Number(r.duration_seconds)),
    };
  }

  async getAllCommunityStatsBySet(): Promise<
    Map<
      string,
      {
        totalAttempts: number;
        averageScorePercent: number;
        averageDurationSeconds: number;
      }
    >
  > {
    const { data, error } = await this.supabase.client
      .from('ctest_attempts')
      .select('exam_set_id, score_percent, duration_seconds')
      .limit(2000);

    const rows = error ? this.memoryAttempts : (data ?? []);
    const grouped = new Map<
      string,
      { count: number; scoreSum: number; durSum: number }
    >();

    for (const r of rows) {
      const curr = grouped.get(r.exam_set_id) ?? {
        count: 0,
        scoreSum: 0,
        durSum: 0,
      };
      curr.count += 1;
      curr.scoreSum += Number(r.score_percent);
      curr.durSum += Number(r.duration_seconds);
      grouped.set(r.exam_set_id, curr);
    }

    const out = new Map<
      string,
      {
        totalAttempts: number;
        averageScorePercent: number;
        averageDurationSeconds: number;
      }
    >();
    for (const [setId, stat] of grouped.entries()) {
      out.set(setId, {
        totalAttempts: stat.count,
        averageScorePercent: Math.round((stat.scoreSum / stat.count) * 10) / 10,
        averageDurationSeconds: Math.round(stat.durSum / stat.count),
      });
    }
    return out;
  }
}
