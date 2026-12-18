import { describe, it, expect, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  gradeWortschatzItem,
  gradeWortschatzSet,
  normalizeWortschatzAnswer,
  toPublicExerciseItem,
} from './utils/dsh-grading.util.js';
import { DshRepository } from './dsh.repository.js';
import { DshService } from './dsh.service.js';
import type { SupabaseService } from '../supabase/supabase.service.js';

function createMockSupabaseUnavailable(): SupabaseService {
  const chain = {
    select: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue({ data: null, error: { message: 'mock_offline' } }),
    eq: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data: null, error: { message: 'mock_offline' } }),
    insert: vi.fn().mockResolvedValue({ data: null, error: { message: 'mock_offline' } }),
  };
  return {
    client: {
      from: vi.fn(() => chain),
    },
  } as unknown as SupabaseService;
}

describe('DSH / TestDaF Wortschatz grading utilities', () => {
  it('normalizes German umlauts, eszett, commas, whitespace and trailing punctuation', () => {
    expect(normalizeWortschatzAnswer('  Strukturwandel.  ')).toBe('strukturwandel');
    expect(normalizeWortschatzAnswer('fördern!')).toBe('foerdern');
    expect(normalizeWortschatzAnswer('Änderung?')).toBe('aenderung');
    expect(normalizeWortschatzAnswer('Übung')).toBe('uebung');
    expect(normalizeWortschatzAnswer('Straße')).toBe('strasse');
    expect(normalizeWortschatzAnswer('schafft ,  schuf , hat geschaffen.')).toBe(
      'schafft, schuf, hat geschaffen',
    );
    expect(normalizeWortschatzAnswer('')).toBe('');
  });

  it('grades exact answer, accepted variants, keywords (correct & partial), and empty input', () => {
    const item = {
      id: 'it-test-1',
      answer: 'Der Strukturwandel in der Arbeitswelt schafft neue Berufe.',
      accepted: ['Der Strukturwandel der Arbeitswelt schafft neue Berufe.'],
      keywords: ['strukturwandel', 'arbeitswelt', 'schafft', 'berufe'],
      explanation_vi: 'Giải thích mẫu.',
    };

    expect(
      gradeWortschatzItem('set-1', item, 'der strukturwandel in der arbeitswelt schafft neue berufe').status,
    ).toBe('correct');

    expect(
      gradeWortschatzItem('set-1', item, 'Der Strukturwandel der Arbeitswelt schafft neue Berufe').status,
    ).toBe('correct');

    // Keyword full match
    const kwFull = gradeWortschatzItem(
      'set-1',
      item,
      'Heute schafft der Strukturwandel viele neue Berufe in der Arbeitswelt.',
    );
    expect(kwFull.status).toBe('correct');
    expect(kwFull.keywords_matched).toBe(4);

    // Keyword partial match
    const kwPartial = gradeWortschatzItem(
      'set-1',
      item,
      'Der Strukturwandel verändert Berufe.',
    );
    expect(kwPartial.status).toBe('partial');
    expect(kwPartial.correct).toBe(false);
    expect(kwPartial.keywords_matched).toBe(2);

    // Empty / whitespace input must always be wrong
    expect(gradeWortschatzItem('set-1', item, '   ').status).toBe('wrong');
  });

  it('strips sensitive grading fields when converting to public exercise item', () => {
    const publicItem = toPublicExerciseItem({
      id: 'it-ta-01-01',
      order: 1,
      prompt: 'Der ___ verändert viele Berufe.',
      options: ['Strukturwandel', 'Bedarf'],
      answer: 'Strukturwandel',
      accepted: ['Wandel'],
      keywords: ['strukturwandel'],
      explanation_vi: 'Không được lộ trước khi chấm.',
      hint: 'der …',
      tags: ['test'],
      vocab_ids: ['ws-ta-01'],
    });

    const json = JSON.stringify(publicItem);
    expect(json).not.toContain('"answer"');
    expect(json).not.toContain('"accepted"');
    expect(json).not.toContain('"keywords"');
    expect(json).not.toContain('explanation_vi');
    expect(json).not.toContain('Không được lộ');
    expect(publicItem.hint).toBe('der …');
  });

  it('grades an entire exercise set accurately', () => {
    const result = gradeWortschatzSet(
      {
        id: 'set-sample',
        items: [
          {
            id: 'i1',
            order: 1,
            prompt: 'Q1',
            answer: 'fördern',
            explanation_vi: 'E1',
          },
          {
            id: 'i2',
            order: 2,
            prompt: 'Q2',
            answer: 'weder noch',
            keywords: ['weder', 'noch'],
            explanation_vi: 'E2',
          },
        ],
      },
      { i1: 'foerdern', i2: 'weder gut' },
    );

    expect(result.total).toBe(2);
    expect(result.correct).toBe(1);
    expect(result.partial).toBe(1);
    expect(result.wrong).toBe(0);
    expect(result.scorePercent).toBe(50);
  });
});

describe('DshService with 220ws dataset', () => {
  it('loads complete 220ws dataset counts and handles praeteritum empty-vocab edge case', async () => {
    const repo = new DshRepository(createMockSupabaseUnavailable());
    const service = new DshService(repo);

    const overview = await service.getOverview();
    expect(overview.stats.chapters).toBe(18);
    expect(overview.stats.sections).toBe(30);
    expect(overview.stats.theory).toBe(31);
    expect(overview.stats.vocabulary).toBe(310);
    expect(overview.stats.patterns).toBe(33);
    expect(overview.stats.exerciseSets).toBe(67);
    expect(overview.stats.items).toBe(396);
    expect(overview.userStats.authenticated).toBe(false);

    // Edge case: praeteritum chapter has 0 vocabulary but has theory & exercise sets
    const prateritum = await service.getChapterDetail('praeteritum');
    expect(prateritum.chapter.id).toBe('praeteritum');
    expect(prateritum.vocabulary).toHaveLength(0);
    expect(prateritum.theory.length).toBeGreaterThan(0);
    expect(prateritum.exerciseSets.length).toBeGreaterThan(0);
  });

  it('serves public exercise set without leaking answers and grades submissions + persists user progress', async () => {
    const repo = new DshRepository(createMockSupabaseUnavailable());
    const service = new DshService(repo);

    const publicSet = await service.getPublicExerciseSet('set-ta-01');
    expect(publicSet.id).toBe('set-ta-01');
    expect(publicSet.items.length).toBeGreaterThan(0);
    const raw = JSON.stringify(publicSet);
    expect(raw).not.toContain('"answer"');
    expect(raw).not.toContain('"explanation_vi"');

    // Single item check (authenticated user)
    const single = await service.checkSingleItem(
      'it-ta-01-01',
      'strukturwandel',
      'user-123',
    );
    expect(single.status).toBe('correct');
    expect(single.reference_answer).toBe('Strukturwandel');

    // Submit full set
    const setRes = await service.submitExerciseSet(
      'set-ta-01',
      { 'it-ta-01-01': 'Strukturwandel' },
      'user-123',
    );
    expect(setRes.set_id).toBe('set-ta-01');
    expect(setRes.correct).toBeGreaterThanOrEqual(1);

    // Overview now reflects authenticated user's progress
    const overviewAfter = await service.getOverview('user-123');
    expect(overviewAfter.userStats.authenticated).toBe(true);
    expect(overviewAfter.userStats.correctItems).toBeGreaterThanOrEqual(1);
  });

  it('throws machine-readable Rule 14 error codes for invalid IDs and payloads', async () => {
    const repo = new DshRepository(createMockSupabaseUnavailable());
    const service = new DshService(repo);

    await expect(service.getChapterDetail('non-existent')).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.getChapterDetail('non-existent')).rejects.toThrow(
      'WS_CHAPTER_NOT_FOUND',
    );

    await expect(service.getPublicExerciseSet('non-existent')).rejects.toThrow(
      'WS_SET_NOT_FOUND',
    );

    await expect(
      service.checkSingleItem('non-existent', 'abc'),
    ).rejects.toThrow('WS_ITEM_NOT_FOUND');

    await expect(
      service.submitExerciseSet(
        'set-ta-01',
        null as unknown as Record<string, string>,
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
