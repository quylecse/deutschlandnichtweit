import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DshController } from './dsh.controller.js';
import { DshService } from './dsh.service.js';
import { DshRepository } from './dsh.repository.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

function createOfflineSupabaseMock(): SupabaseService {
  const chain = {
    select: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue({ data: null, error: { message: 'mock_offline' } }),
    eq: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data: null, error: { message: 'mock_offline' } }),
    insert: vi.fn().mockResolvedValue({ data: null, error: { message: 'mock_offline' } }),
  };
  return {
    client: { from: vi.fn(() => chain) },
  } as unknown as SupabaseService;
}

describe('DshController HTTP integration', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DshController],
      providers: [
        DshService,
        DshRepository,
        {
          provide: SupabaseService,
          useValue: createOfflineSupabaseMock(),
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/dsh/overview returns complete 220ws dataset stats and 18 chapters', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/dsh/overview')
      .expect(200);

    expect(res.body.stats).toMatchObject({
      chapters: 18,
      sections: 30,
      theory: 31,
      vocabulary: 310,
      patterns: 33,
      exerciseSets: 67,
      items: 396,
    });
    expect(res.body.chapters).toHaveLength(18);
  });

  it('GET /api/dsh/chapters/statistik returns theory, patterns, vocabulary, and exercise sets', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/dsh/chapters/statistik')
      .expect(200);

    expect(res.body.chapter.id).toBe('statistik');
    expect(res.body.theory.length).toBe(2);
    expect(res.body.vocabulary.length).toBe(21);
    expect(res.body.patterns.length).toBeGreaterThan(0);
    expect(res.body.exerciseSets.length).toBe(5);
  });

  it('GET /api/dsh/chapters/unknown returns 404 with Rule 14 code WS_CHAPTER_NOT_FOUND', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/dsh/chapters/unknown')
      .expect(404);

    expect(res.body.message).toBe('WS_CHAPTER_NOT_FOUND');
  });

  it('GET /api/dsh/sets/set-st-01 sets noindex header and never leaks answers', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/dsh/sets/set-st-01')
      .expect(200);

    expect(res.headers['x-robots-tag']).toContain('noindex');
    expect(res.body.id).toBe('set-st-01');
    expect(res.body.items.length).toBeGreaterThan(0);

    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('"answer"');
    expect(serialized).not.toContain('"explanation_vi"');
  });

  it('POST /api/dsh/check-item grades single answer and rejects invalid DTO', async () => {
    const okRes = await request(app.getHttpServer())
      .post('/api/dsh/check-item')
      .send({ itemId: 'it-st-01-01', response: 'gestiegen' })
      .expect(200);

    expect(okRes.body.status).toBe('correct');
    expect(okRes.body.reference_answer).toBe('gestiegen');
    expect(okRes.body.explanation_vi).toBeTruthy();

    await request(app.getHttpServer())
      .post('/api/dsh/check-item')
      .send({ itemId: '', response: 'gestiegen' })
      .expect(400);
  });

  it('POST /api/dsh/sets/set-st-01/submit grades full set accurately', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/dsh/sets/set-st-01/submit')
      .send({
        responses: {
          'it-st-01-01': 'gestiegen',
        },
      })
      .expect(200);

    expect(res.body.set_id).toBe('set-st-01');
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.correct).toBe(1);
    expect(res.body.results[0].status).toBe('correct');
  });
});
