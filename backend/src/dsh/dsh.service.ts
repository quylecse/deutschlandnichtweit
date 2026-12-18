import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DshRepository } from './dsh.repository.js';
import type {
  ChapterDetailResponse,
  ChapterSummary,
  DshOverviewResponse,
  ExerciseSetSummary,
  ItemCheckResult,
  PublicExerciseSetDetail,
  SetCheckResult,
  UserAttemptRecord,
} from './types/dsh.interface.js';
import {
  gradeWortschatzItem,
  gradeWortschatzSet,
  toPublicExerciseItem,
} from './utils/dsh-grading.util.js';

@Injectable()
export class DshService {
  // Chống spam chấm điểm (120 lượt / 5 phút mỗi người dùng hoặc khách)
  private readonly rateWindowMs = 5 * 60 * 1000;
  private readonly maxChecksPerWindow = 120;
  private readonly checkTimestamps = new Map<string, number[]>();

  constructor(private readonly repository: DshRepository) {}

  private enforceRateLimit(actorKey: string): void {
    const now = Date.now();
    const recent = (this.checkTimestamps.get(actorKey) ?? []).filter(
      (ts) => now - ts < this.rateWindowMs,
    );

    if (recent.length >= this.maxChecksPerWindow) {
      throw new HttpException(
        'WS_RATE_LIMIT_EXCEEDED',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    recent.push(now);
    this.checkTimestamps.set(actorKey, recent);
  }

  /**
   * Tổng hợp trạng thái tốt nhất cho từng item của người dùng (correct > partial > wrong)
   */
  private buildBestItemStatusMap(
    attempts: UserAttemptRecord[],
  ): Map<string, { status: UserAttemptRecord['status']; lastAt: string }> {
    const rank = { wrong: 0, partial: 1, correct: 2 } as const;
    const map = new Map<
      string,
      { status: UserAttemptRecord['status']; lastAt: string }
    >();

    for (const att of attempts) {
      const existing = map.get(att.item_id);
      if (!existing) {
        map.set(att.item_id, { status: att.status, lastAt: att.created_at });
      } else {
        const bestStatus =
          rank[att.status] > rank[existing.status]
            ? att.status
            : existing.status;
        const latestAt =
          att.created_at > existing.lastAt ? att.created_at : existing.lastAt;
        map.set(att.item_id, { status: bestStatus, lastAt: latestAt });
      }
    }
    return map;
  }

  async getOverview(userId?: string): Promise<DshOverviewResponse> {
    const [dataset, attempts] = await Promise.all([
      this.repository.getDataset(),
      userId ? this.repository.getUserAttempts(userId) : Promise.resolve([]),
    ]);

    const bestByItem = this.buildBestItemStatusMap(attempts);
    const totalSections = dataset.chapters.reduce(
      (acc, c) => acc + c.sections.length,
      0,
    );
    const totalItems = dataset.exerciseSets.reduce(
      (acc, s) => acc + s.items.length,
      0,
    );

    const chapters: ChapterSummary[] = dataset.chapters.map((ch) => {
      const chTheory = dataset.theory.filter((t) => t.chapter === ch.id);
      const chVocab = dataset.vocabulary.filter((v) => v.chapter === ch.id);
      const chPatterns = dataset.patterns.filter((p) => p.chapter === ch.id);
      const chSets = dataset.exerciseSets.filter((s) => s.chapter === ch.id);
      const chItems = chSets.flatMap((s) => s.items);

      let attempted = 0;
      let correct = 0;
      for (const item of chItems) {
        const st = bestByItem.get(item.id);
        if (st) {
          attempted += 1;
          if (st.status === 'correct') correct += 1;
        }
      }

      const completionPercent =
        chItems.length === 0 ? 0 : Math.round((correct / chItems.length) * 100);

      return {
        id: ch.id,
        roman: ch.roman,
        title_de: ch.title_de,
        title_vi: ch.title_vi,
        level_range: ch.level_range,
        focus_vi: ch.focus_vi,
        sectionCount: ch.sections.length,
        theoryCount: chTheory.length,
        vocabCount: chVocab.length,
        patternCount: chPatterns.length,
        exerciseSetCount: chSets.length,
        itemCount: chItems.length,
        userProgress: {
          attemptedItems: attempted,
          correctItems: correct,
          completionPercent,
        },
      };
    });

    const userAttempted = bestByItem.size;
    let userCorrect = 0;
    for (const v of bestByItem.values()) {
      if (v.status === 'correct') userCorrect += 1;
    }

    return {
      stats: {
        chapters: dataset.chapters.length,
        sections: totalSections,
        theory: dataset.theory.length,
        vocabulary: dataset.vocabulary.length,
        patterns: dataset.patterns.length,
        exerciseSets: dataset.exerciseSets.length,
        items: totalItems,
      },
      userStats: {
        authenticated: Boolean(userId),
        attemptedItems: userAttempted,
        correctItems: userCorrect,
        accuracyPercent:
          userAttempted === 0
            ? 0
            : Math.round((userCorrect / userAttempted) * 100),
      },
      chapters,
    };
  }

  async getChapterDetail(
    chapterId: string,
    userId?: string,
  ): Promise<ChapterDetailResponse> {
    const [dataset, attempts] = await Promise.all([
      this.repository.getDataset(),
      userId ? this.repository.getUserAttempts(userId) : Promise.resolve([]),
    ]);

    const idx = dataset.chapters.findIndex((c) => c.id === chapterId);
    if (idx === -1) {
      throw new NotFoundException('WS_CHAPTER_NOT_FOUND');
    }

    const chapter = dataset.chapters[idx];
    const bestByItem = this.buildBestItemStatusMap(attempts);

    const theory = dataset.theory.filter((t) => t.chapter === chapter.id);
    const patterns = dataset.patterns.filter((p) => p.chapter === chapter.id);
    const vocabulary = dataset.vocabulary.filter(
      (v) => v.chapter === chapter.id,
    );
    const rawSets = dataset.exerciseSets.filter(
      (s) => s.chapter === chapter.id,
    );

    const exerciseSets: ExerciseSetSummary[] = rawSets.map((s) => {
      let attemptedItems = 0;
      let correctItems = 0;
      let lastAttemptAt: string | null = null;

      for (const item of s.items) {
        const st = bestByItem.get(item.id);
        if (st) {
          attemptedItems += 1;
          if (st.status === 'correct') correctItems += 1;
          if (!lastAttemptAt || st.lastAt > lastAttemptAt) {
            lastAttemptAt = st.lastAt;
          }
        }
      }

      return {
        id: s.id,
        order: s.order,
        type: s.type,
        chapter: s.chapter,
        chapterTitleVi: chapter.title_vi,
        chapterRoman: chapter.roman,
        level: s.level,
        title_de: s.title_de,
        title_vi: s.title_vi,
        instructions_de: s.instructions_de,
        instructions_vi: s.instructions_vi,
        est_minutes: s.est_minutes,
        item_count: s.items.length,
        userProgress: {
          attemptedItems,
          correctItems,
          lastAttemptAt,
        },
      };
    });

    const prev = idx > 0 ? dataset.chapters[idx - 1] : null;
    const next =
      idx < dataset.chapters.length - 1 ? dataset.chapters[idx + 1] : null;

    return {
      chapter,
      theory,
      patterns,
      vocabulary,
      exerciseSets,
      prevChapter: prev
        ? { id: prev.id, roman: prev.roman, title_vi: prev.title_vi }
        : null,
      nextChapter: next
        ? { id: next.id, roman: next.roman, title_vi: next.title_vi }
        : null,
    };
  }

  async listExerciseSets(
    filters: { chapter?: string; level?: string; type?: string },
    userId?: string,
  ): Promise<ExerciseSetSummary[]> {
    const [dataset, attempts] = await Promise.all([
      this.repository.getDataset(),
      userId ? this.repository.getUserAttempts(userId) : Promise.resolve([]),
    ]);

    const bestByItem = this.buildBestItemStatusMap(attempts);
    const chapterMap = new Map(dataset.chapters.map((c) => [c.id, c]));

    let sets = dataset.exerciseSets;
    if (filters.chapter) {
      sets = sets.filter((s) => s.chapter === filters.chapter);
    }
    if (filters.level) {
      sets = sets.filter((s) => s.level === filters.level);
    }
    if (filters.type) {
      sets = sets.filter((s) => s.type === filters.type);
    }

    return sets.map((s) => {
      const ch = chapterMap.get(s.chapter);
      let attemptedItems = 0;
      let correctItems = 0;
      let lastAttemptAt: string | null = null;

      for (const item of s.items) {
        const st = bestByItem.get(item.id);
        if (st) {
          attemptedItems += 1;
          if (st.status === 'correct') correctItems += 1;
          if (!lastAttemptAt || st.lastAt > lastAttemptAt) {
            lastAttemptAt = st.lastAt;
          }
        }
      }

      return {
        id: s.id,
        order: s.order,
        type: s.type,
        chapter: s.chapter,
        chapterTitleVi: ch?.title_vi ?? s.chapter,
        chapterRoman: ch?.roman ?? '',
        level: s.level,
        title_de: s.title_de,
        title_vi: s.title_vi,
        instructions_de: s.instructions_de,
        instructions_vi: s.instructions_vi,
        est_minutes: s.est_minutes,
        item_count: s.items.length,
        userProgress: {
          attemptedItems,
          correctItems,
          lastAttemptAt,
        },
      };
    });
  }

  async getPublicExerciseSet(setId: string): Promise<PublicExerciseSetDetail> {
    const dataset = await this.repository.getDataset();
    const idx = dataset.exerciseSets.findIndex((s) => s.id === setId);
    if (idx === -1) {
      throw new NotFoundException('WS_SET_NOT_FOUND');
    }

    const set = dataset.exerciseSets[idx];
    const chapter = dataset.chapters.find((c) => c.id === set.chapter);
    const sameChapterSets = dataset.exerciseSets.filter(
      (s) => s.chapter === set.chapter,
    );
    const localIdx = sameChapterSets.findIndex((s) => s.id === set.id);

    return {
      id: set.id,
      order: set.order,
      type: set.type,
      chapter: set.chapter,
      chapterTitleDe: chapter?.title_de ?? set.chapter,
      chapterTitleVi: chapter?.title_vi ?? set.chapter,
      chapterRoman: chapter?.roman ?? '',
      level: set.level,
      title_de: set.title_de,
      title_vi: set.title_vi,
      instructions_de: set.instructions_de,
      instructions_vi: set.instructions_vi,
      est_minutes: set.est_minutes,
      item_count: set.items.length,
      items: set.items.map(toPublicExerciseItem),
      prevSetId: localIdx > 0 ? sameChapterSets[localIdx - 1].id : null,
      nextSetId:
        localIdx >= 0 && localIdx < sameChapterSets.length - 1
          ? sameChapterSets[localIdx + 1].id
          : null,
    };
  }

  async checkSingleItem(
    itemId: string,
    response: string,
    userId?: string,
    actorKey = 'guest',
  ): Promise<ItemCheckResult> {
    this.enforceRateLimit(userId ?? actorKey);

    const dataset = await this.repository.getDataset();
    for (const set of dataset.exerciseSets) {
      const item = set.items.find((i) => i.id === itemId);
      if (item) {
        const result = gradeWortschatzItem(set.id, item, response);
        if (userId) {
          await this.repository.saveUserAttempts(userId, [
            {
              item_id: item.id,
              response,
              status: result.status,
            },
          ]);
        }
        return result;
      }
    }

    throw new NotFoundException('WS_ITEM_NOT_FOUND');
  }

  async submitExerciseSet(
    setId: string,
    responses: Record<string, string>,
    userId?: string,
    actorKey = 'guest',
  ): Promise<SetCheckResult> {
    this.enforceRateLimit(userId ?? actorKey);

    if (!responses || typeof responses !== 'object' || Array.isArray(responses)) {
      throw new BadRequestException('WS_INVALID_RESPONSES');
    }

    const keys = Object.keys(responses);
    if (keys.length > 200) {
      throw new BadRequestException('WS_INVALID_RESPONSES');
    }

    const sanitized: Record<string, string> = {};
    for (const key of keys) {
      const val = responses[key];
      if (typeof val !== 'string' || val.length > 600) {
        throw new BadRequestException('WS_INVALID_RESPONSES');
      }
      sanitized[key] = val;
    }

    const dataset = await this.repository.getDataset();
    const set = dataset.exerciseSets.find((s) => s.id === setId);
    if (!set) {
      throw new NotFoundException('WS_SET_NOT_FOUND');
    }

    const graded = gradeWortschatzSet(set, sanitized);

    if (userId) {
      await this.repository.saveUserAttempts(
        userId,
        graded.results.map((r) => ({
          item_id: r.item_id,
          response: sanitized[r.item_id] ?? '',
          status: r.status,
        })),
      );
    }

    return graded;
  }
}
