-- ==============================================================================
-- Migration: Create C-Test Practice Module Tables
-- Description: Khởi tạo bảng dữ liệu C-Test (tương thích mzl-quiz-data/sql/seed.sql)
--              và bảng lưu lịch sử làm bài (ctest_attempts) phục vụ so sánh kết quả.
-- Security:    Khóa hoàn toàn quyền đọc trực tiếp từ anon/authenticated trên Supabase
--              để chống quét dữ liệu; mọi truy cập phải đi qua NestJS (service_role)
--              kèm JwtAuthGuard.
-- ==============================================================================

-- 1. Enum trình độ
DO $$ BEGIN
  CREATE TYPE public.quiz_level AS ENUM ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Bảng chủ đề C-Test
CREATE TABLE IF NOT EXISTS public.quiz_topics (
  slug      TEXT PRIMARY KEY,
  name_de   TEXT NOT NULL,
  name_vi   TEXT NOT NULL
);

-- 3. Bảng bài đọc C-Test
CREATE TABLE IF NOT EXISTS public.quiz_exercises (
  id               TEXT PRIMARY KEY,
  book             SMALLINT NOT NULL,
  source_no        SMALLINT NOT NULL,
  title            TEXT NOT NULL,
  chapter          SMALLINT NOT NULL,
  chapter_title    TEXT NOT NULL,
  level            public.quiz_level NOT NULL,
  difficulty       SMALLINT NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  difficulty_label TEXT NOT NULL,
  topic_slug       TEXT NOT NULL REFERENCES public.quiz_topics(slug),
  gap_mode         TEXT NOT NULL,
  word_count       INT NOT NULL,
  gap_count        INT NOT NULL,
  gap_density      NUMERIC(4,3) NOT NULL,
  est_minutes      INT NOT NULL,
  body             TEXT NOT NULL,
  masked_body      TEXT NOT NULL,
  needs_review     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::TEXT, NOW()),
  UNIQUE (book, source_no)
);

CREATE INDEX IF NOT EXISTS quiz_exercises_topic_idx      ON public.quiz_exercises (topic_slug);
CREATE INDEX IF NOT EXISTS quiz_exercises_level_idx      ON public.quiz_exercises (level);
CREATE INDEX IF NOT EXISTS quiz_exercises_difficulty_idx ON public.quiz_exercises (difficulty);
CREATE INDEX IF NOT EXISTS quiz_exercises_book_idx       ON public.quiz_exercises (book);

-- 4. Bảng chỗ trống & đáp án (chỉ server đọc qua service_role)
CREATE TABLE IF NOT EXISTS public.quiz_gaps (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  exercise_id TEXT NOT NULL REFERENCES public.quiz_exercises(id) ON DELETE CASCADE,
  ord         INT NOT NULL,
  prefix      TEXT NOT NULL,
  answer      TEXT NOT NULL,
  word        TEXT NOT NULL,
  char_start  INT NOT NULL,
  char_end    INT NOT NULL,
  UNIQUE (exercise_id, ord)
);

CREATE INDEX IF NOT EXISTS quiz_gaps_exercise_idx ON public.quiz_gaps (exercise_id, ord);

-- 5. Bảng lịch sử làm bộ đề C-Test của thành viên (phục vụ so sánh kết quả)
CREATE TABLE IF NOT EXISTS public.ctest_attempts (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  exam_set_id        TEXT NOT NULL,
  exam_profile       TEXT NOT NULL,
  mode               TEXT NOT NULL CHECK (mode IN ('exam', 'practice')),
  total_gaps         INT NOT NULL CHECK (total_gaps > 0),
  correct_gaps       INT NOT NULL CHECK (correct_gaps >= 0),
  score_percent      NUMERIC(5,2) NOT NULL CHECK (score_percent >= 0 AND score_percent <= 100),
  german_grade       NUMERIC(3,1) NOT NULL,
  passed             BOOLEAN NOT NULL DEFAULT FALSE,
  duration_seconds   INT NOT NULL CHECK (duration_seconds >= 0),
  time_limit_seconds INT NOT NULL CHECK (time_limit_seconds > 0),
  text_results       JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('utc'::TEXT, NOW())
);

CREATE INDEX IF NOT EXISTS idx_ctest_attempts_user_created
  ON public.ctest_attempts (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ctest_attempts_set_created
  ON public.ctest_attempts (exam_set_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ctest_attempts_user_set
  ON public.ctest_attempts (user_id, exam_set_id, created_at DESC);

-- 6. Row Level Security (Khóa toàn bộ truy cập công khai, chỉ cho phép service_role)
ALTER TABLE public.quiz_topics    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_gaps      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ctest_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS quiz_topics_read    ON public.quiz_topics;
DROP POLICY IF EXISTS quiz_exercises_read ON public.quiz_exercises;

DO $do$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON public.quiz_topics, public.quiz_exercises, public.quiz_gaps, public.ctest_attempts FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_topics, public.quiz_exercises, public.quiz_gaps, public.ctest_attempts TO service_role';
  END IF;
END $do$;
