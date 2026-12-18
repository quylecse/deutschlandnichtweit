import { Injectable, Logger } from '@nestjs/common';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { SupabaseService } from '../supabase/supabase.service.js';
import type {
  CefrLevel,
  Chapter,
  ContrastSet,
  ExerciseType,
  InternalExerciseItem,
  InternalExerciseSet,
  ItemStatus,
  PatternVariant,
  Section,
  TheoryBlock,
  TheoryEntry,
  UserAttemptRecord,
  WordEntry,
  WortschatzDataset,
} from './types/dsh.interface.js';

interface ChaptersJsonWrapper {
  chapters: Chapter[];
}

interface VocabularyJsonWrapper {
  vocabulary: WordEntry[];
}

interface PatternsJsonWrapper {
  patterns: ContrastSet[];
}

interface TheoryJsonWrapper {
  theory: TheoryEntry[];
}

interface ExercisesJsonWrapper {
  sets: InternalExerciseSet[];
}

@Injectable()
export class DshRepository {
  private readonly logger = new Logger(DshRepository.name);
  private cachedDataset: WortschatzDataset | null = null;
  private cacheLoadedAt = 0;
  private readonly CACHE_TTL_MS = 15 * 60 * 1000;

  // Fallback bộ nhớ tạm khi môi trường dev chưa chạy migration ws_user_attempts
  private readonly memoryAttempts: UserAttemptRecord[] = [];

  constructor(private readonly supabase: SupabaseService) {}

  async getDataset(): Promise<WortschatzDataset> {
    const now = Date.now();
    if (this.cachedDataset && now - this.cacheLoadedAt < this.CACHE_TTL_MS) {
      return this.cachedDataset;
    }

    let dataset = await this.loadFromSupabase();
    if (!dataset || dataset.chapters.length === 0) {
      this.logger.warn(
        'Bảng ws_* trên Supabase chưa có dữ liệu. Đang tải dữ liệu dự phòng từ 220ws/wortschatz-data/data/.',
      );
      dataset = this.loadFromLocalJson();
    }

    this.cachedDataset = dataset;
    this.cacheLoadedAt = now;
    return dataset;
  }

  // ============================================================================
  // 1. LOAD DATASET (SUPABASE PRIMARY + LOCAL JSON FALLBACK)
  // ============================================================================

  private async loadFromSupabase(): Promise<WortschatzDataset | null> {
    try {
      const [
        chaptersRes,
        sectionsRes,
        vocabRes,
        patternsRes,
        theoryRes,
        setsRes,
      ] = await Promise.all([
        this.supabase.client
          .from('ws_chapters')
          .select(
            'id, roman, title_de, title_vi, level_range, book_pages, focus_vi, sort_order',
          )
          .order('sort_order', { ascending: true }),
        this.supabase.client
          .from('ws_sections')
          .select('id, chapter_id, title_de, title_vi, book_pages, sort_order')
          .order('sort_order', { ascending: true }),
        this.supabase.client
          .from('ws_vocabulary')
          .select(
            'id, lemma, pos, level, chapter_id, section_id, meaning_vi, article, plural, present, preterite, perfect, reflexive, constructions, synonyms, antonyms, related, derived_from, note_vi, example_de, tags, sort_order',
          )
          .order('sort_order', { ascending: true }),
        this.supabase.client
          .from('ws_patterns')
          .select(
            'id, chapter_id, level, title_de, title_vi, rule_vi, variants, vocab_ids, sort_order',
          )
          .order('sort_order', { ascending: true }),
        this.supabase.client
          .from('ws_theory')
          .select(
            'id, chapter_id, section_id, level, title_de, title_vi, summary_vi, blocks, vocab_ids, pattern_ids, sort_order',
          )
          .order('sort_order', { ascending: true }),
        this.supabase.client
          .from('ws_exercise_sets')
          .select(
            'id, type, chapter_id, level, title_de, title_vi, instructions_de, instructions_vi, est_minutes, sort_order',
          )
          .order('sort_order', { ascending: true }),
      ]);

      if (
        chaptersRes.error ||
        sectionsRes.error ||
        vocabRes.error ||
        patternsRes.error ||
        theoryRes.error ||
        setsRes.error ||
        !chaptersRes.data?.length
      ) {
        return null;
      }

      // Đọc toàn bộ ws_exercise_items (phân trang 1000 dòng/lần để tránh giới hạn mặc định)
      const itemsBySet = new Map<string, InternalExerciseItem[]>();
      const pageSize = 1000;
      let from = 0;

      while (true) {
        const { data: itemRows, error: itemError } = await this.supabase.client
          .from('ws_exercise_items')
          .select(
            'id, set_id, sort_order, prompt, options, answer, accepted, keywords, pairs, hint, explanation_vi, tags, vocab_ids',
          )
          .order('set_id', { ascending: true })
          .order('sort_order', { ascending: true })
          .range(from, from + pageSize - 1);

        if (itemError) {
          this.logger.error(`Lỗi tải ws_exercise_items: ${itemError.message}`);
          return null;
        }

        if (!itemRows || itemRows.length === 0) break;

        for (const row of itemRows) {
          const list = itemsBySet.get(row.set_id) ?? [];
          list.push({
            id: row.id,
            order: row.sort_order,
            prompt: row.prompt,
            options: Array.isArray(row.options) ? row.options : [],
            answer: row.answer,
            accepted: Array.isArray(row.accepted) ? row.accepted : [],
            keywords: Array.isArray(row.keywords) ? row.keywords : [],
            pairs: Array.isArray(row.pairs) ? row.pairs : undefined,
            hint: row.hint ?? undefined,
            explanation_vi: row.explanation_vi ?? '',
            tags: Array.isArray(row.tags) ? row.tags : [],
            vocab_ids: Array.isArray(row.vocab_ids) ? row.vocab_ids : [],
          });
          itemsBySet.set(row.set_id, list);
        }

        if (itemRows.length < pageSize) break;
        from += pageSize;
      }

      const sectionsByChapter = new Map<string, Section[]>();
      for (const s of sectionsRes.data ?? []) {
        const list = sectionsByChapter.get(s.chapter_id) ?? [];
        list.push({
          id: s.id,
          title_de: s.title_de,
          title_vi: s.title_vi,
          book_pages: Array.isArray(s.book_pages) ? s.book_pages : [],
        });
        sectionsByChapter.set(s.chapter_id, list);
      }

      const chapters: Chapter[] = chaptersRes.data.map((c) => ({
        id: c.id,
        roman: c.roman,
        title_de: c.title_de,
        title_vi: c.title_vi,
        level_range: c.level_range,
        book_pages: Array.isArray(c.book_pages) ? c.book_pages : [],
        focus_vi: c.focus_vi ?? '',
        sections: sectionsByChapter.get(c.id) ?? [],
      }));

      const vocabulary: WordEntry[] = (vocabRes.data ?? []).map((v) => ({
        id: v.id,
        lemma: v.lemma,
        pos: v.pos,
        level: v.level as CefrLevel,
        chapter: v.chapter_id,
        section: v.section_id ?? '',
        meaning_vi: v.meaning_vi,
        article: v.article ?? undefined,
        plural: v.plural ?? undefined,
        present: v.present ?? undefined,
        preterite: v.preterite ?? undefined,
        perfect: v.perfect ?? undefined,
        reflexive: Boolean(v.reflexive),
        constructions: Array.isArray(v.constructions) ? v.constructions : [],
        synonyms: Array.isArray(v.synonyms) ? v.synonyms : [],
        antonyms: Array.isArray(v.antonyms) ? v.antonyms : [],
        related: Array.isArray(v.related) ? v.related : [],
        derived_from: v.derived_from ?? undefined,
        note_vi: v.note_vi ?? undefined,
        example_de: v.example_de ?? undefined,
        tags: Array.isArray(v.tags) ? v.tags : [],
      }));

      const patterns: ContrastSet[] = (patternsRes.data ?? []).map((p) => ({
        id: p.id,
        chapter: p.chapter_id,
        level: p.level as CefrLevel,
        title_de: p.title_de,
        title_vi: p.title_vi,
        rule_vi: p.rule_vi,
        variants: (Array.isArray(p.variants)
          ? p.variants
          : []) as PatternVariant[],
        vocab_ids: Array.isArray(p.vocab_ids) ? p.vocab_ids : [],
      }));

      const theory: TheoryEntry[] = (theoryRes.data ?? []).map((t) => ({
        id: t.id,
        chapter: t.chapter_id,
        section: t.section_id ?? undefined,
        level: t.level as CefrLevel,
        title_de: t.title_de,
        title_vi: t.title_vi,
        summary_vi: t.summary_vi,
        blocks: (Array.isArray(t.blocks) ? t.blocks : []) as TheoryBlock[],
        vocab_ids: Array.isArray(t.vocab_ids) ? t.vocab_ids : [],
        pattern_ids: Array.isArray(t.pattern_ids) ? t.pattern_ids : [],
      }));

      const exerciseSets: InternalExerciseSet[] = (setsRes.data ?? []).map(
        (s) => {
          const items = (itemsBySet.get(s.id) ?? []).sort(
            (a, b) => a.order - b.order,
          );
          return {
            id: s.id,
            order: s.sort_order,
            type: s.type as ExerciseType,
            chapter: s.chapter_id,
            level: s.level as CefrLevel,
            title_de: s.title_de,
            title_vi: s.title_vi,
            instructions_de: s.instructions_de,
            instructions_vi: s.instructions_vi,
            est_minutes: s.est_minutes,
            item_count: items.length,
            items,
          };
        },
      );

      return { chapters, vocabulary, patterns, theory, exerciseSets };
    } catch (error) {
      this.logger.warn(
        `Không thể tải dataset 220ws từ Supabase: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  private resolveDataDir(): string | null {
    const candidates = [
      resolve(process.cwd(), '220ws/wortschatz-data/data'),
      resolve(process.cwd(), '../220ws/wortschatz-data/data'),
      resolve(process.cwd(), '../../220ws/wortschatz-data/data'),
    ];
    for (const dir of candidates) {
      if (existsSync(resolve(dir, 'chapters.json'))) {
        return dir;
      }
    }
    return null;
  }

  private readJsonFile<T>(dir: string, filename: string): T {
    const raw = readFileSync(resolve(dir, filename), 'utf8');
    return JSON.parse(raw) as T;
  }

  private loadFromLocalJson(): WortschatzDataset {
    const dir = this.resolveDataDir();
    if (!dir) {
      this.logger.error(
        'Không tìm thấy thư mục 220ws/wortschatz-data/data trên ổ đĩa.',
      );
      return {
        chapters: [],
        vocabulary: [],
        patterns: [],
        theory: [],
        exerciseSets: [],
      };
    }

    const chaptersFile = this.readJsonFile<ChaptersJsonWrapper>(
      dir,
      'chapters.json',
    );
    const vocabFile = this.readJsonFile<VocabularyJsonWrapper>(
      dir,
      'vocabulary.json',
    );
    const patternsFile = this.readJsonFile<PatternsJsonWrapper>(
      dir,
      'patterns.json',
    );
    const theoryFile = this.readJsonFile<TheoryJsonWrapper>(dir, 'theory.json');
    const exercisesFile = this.readJsonFile<ExercisesJsonWrapper>(
      dir,
      'exercises.json',
    );

    const exerciseSets: InternalExerciseSet[] = (exercisesFile.sets ?? []).map(
      (s) => ({
        ...s,
        item_count: s.items?.length ?? s.item_count ?? 0,
        items: (s.items ?? []).slice().sort((a, b) => a.order - b.order),
      }),
    );

    return {
      chapters: chaptersFile.chapters ?? [],
      vocabulary: vocabFile.vocabulary ?? [],
      patterns: patternsFile.patterns ?? [],
      theory: theoryFile.theory ?? [],
      exerciseSets,
    };
  }

  // ============================================================================
  // 2. USER ATTEMPTS (SUPABASE PRIMARY + IN-MEMORY FALLBACK)
  // ============================================================================

  async getUserAttempts(userId: string): Promise<UserAttemptRecord[]> {
    try {
      const { data, error } = await this.supabase.client
        .from('ws_user_attempts')
        .select('id, user_id, item_id, response, status, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(2000);

      if (!error && data) {
        return data as UserAttemptRecord[];
      }
    } catch {
      // fallback to memory
    }

    return this.memoryAttempts
      .filter((a) => a.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async saveUserAttempts(
    userId: string,
    entries: Array<{ item_id: string; response: string; status: ItemStatus }>,
  ): Promise<void> {
    if (entries.length === 0) return;

    const now = new Date().toISOString();
    const rows: UserAttemptRecord[] = entries.map((e) => ({
      id: randomUUID(),
      user_id: userId,
      item_id: e.item_id,
      response: e.response.slice(0, 600),
      status: e.status,
      created_at: now,
    }));

    try {
      const { error } = await this.supabase.client
        .from('ws_user_attempts')
        .insert(
          rows.map((r) => ({
            user_id: r.user_id,
            item_id: r.item_id,
            response: r.response,
            status: r.status,
          })),
        );

      if (!error) return;
      this.logger.warn(
        `Không thể lưu ws_user_attempts lên Supabase (${error.message}), chuyển sang bộ nhớ tạm.`,
      );
    } catch {
      // fallback to memory
    }

    this.memoryAttempts.push(...rows);
    if (this.memoryAttempts.length > 5000) {
      this.memoryAttempts.splice(0, this.memoryAttempts.length - 5000);
    }
  }
}
