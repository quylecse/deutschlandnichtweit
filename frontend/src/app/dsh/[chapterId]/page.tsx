'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  Eye,
  EyeOff,
  GitCompare,
  Layers,
  Loader2,
  PenTool,
  Search,
} from 'lucide-react';
import SiteFooter from '../../components/SiteFooter';
import DshHeader from '../../components/dsh/DshHeader';
import TheoryBlockView from '../../components/dsh/TheoryBlockView';
import FormattedEditorialText from '../../components/dsh/FormattedEditorialText';
import RequireAuth from '../../components/auth/RequireAuth';
import { useDshChapter } from '../../hooks/useDsh';
import {
  EXERCISE_TYPE_LABELS,
  POS_LABELS,
  getDshErrorMessage,
} from '../../types/dsh';

type ChapterTab = 'theory' | 'vocab' | 'patterns' | 'exercises';

function parseTab(raw: string | null): ChapterTab {
  if (
    raw === 'theory' ||
    raw === 'vocab' ||
    raw === 'patterns' ||
    raw === 'exercises'
  ) {
    return raw;
  }
  return 'theory';
}

function DshChapterContent() {
  const params = useParams<{ chapterId: string }>();
  const searchParams = useSearchParams();
  const chapterId = params?.chapterId ?? '';

  const [activeTab, setActiveTab] = useState<ChapterTab>(() =>
    parseTab(searchParams.get('tab')),
  );
  const [vocabSearch, setVocabSearch] = useState('');
  const [hideMeanings, setHideMeanings] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const { data, isLoading, error } = useDshChapter(chapterId);

  const sectionTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const sec of data?.chapter.sections ?? []) {
      map.set(sec.id, sec.title_vi);
    }
    return map;
  }, [data]);

  const filteredVocab = useMemo(() => {
    const list = data?.vocabulary ?? [];
    const q = vocabSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (v) =>
        v.lemma.toLowerCase().includes(q) ||
        v.meaning_vi.toLowerCase().includes(q) ||
        (v.example_de ?? '').toLowerCase().includes(q),
    );
  }, [data, vocabSearch]);

  const toggleRevealWord = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex flex-col justify-between">
      <div>
        <DshHeader />

        <main className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
          <div className="mb-5">
            <Link
              href="/dsh"
              className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#5A5955] hover:text-[#111111] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Tất cả 18 chương DSH / TestDaF</span>
            </Link>
          </div>

          {isLoading ? (
            <div className="py-24 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
            </div>
          ) : error || !data ? (
            <div className="p-6 border border-[#111111] bg-[#FAF2EF] text-[#A32A15] text-xs font-mono">
              {getDshErrorMessage(
                error instanceof Error ? error.message : 'WS_CHAPTER_NOT_FOUND',
              )}
            </div>
          ) : (
            <>
              {/* Chapter Masthead */}
              <section className="border-b border-[#111111] pb-5 mb-6 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="px-2.5 py-0.5 bg-[#111111] text-[#F6F5F0] uppercase">
                    Chương {data.chapter.roman}
                  </span>
                  <span className="text-[#6E6D68]">
                    {data.chapter.title_vi}
                  </span>
                </div>
                <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#111111]">
                  {data.chapter.title_de}
                </h1>
              </section>

              {/* 4-Tab Workspace Switcher */}
              <div className="flex flex-wrap border border-[#111111] bg-[#EFECE6] mb-6">
                <button
                  type="button"
                  onClick={() => setActiveTab('theory')}
                  className={`flex-1 min-w-[140px] px-4 py-2.5 text-xs font-mono uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    activeTab === 'theory'
                      ? 'bg-[#111111] text-[#F6F5F0]'
                      : 'text-[#111111] hover:bg-[#E4E0D8]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Lý thuyết ({data.theory.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('vocab')}
                  className={`flex-1 min-w-[140px] px-4 py-2.5 text-xs font-mono uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer border-t sm:border-t-0 sm:border-l border-[#111111] transition-colors ${
                    activeTab === 'vocab'
                      ? 'bg-[#111111] text-[#F6F5F0]'
                      : 'text-[#111111] hover:bg-[#E4E0D8]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Từ vựng ({data.vocabulary.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('patterns')}
                  className={`flex-1 min-w-[140px] px-4 py-2.5 text-xs font-mono uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer border-t md:border-t-0 md:border-l border-[#111111] transition-colors ${
                    activeTab === 'patterns'
                      ? 'bg-[#111111] text-[#F6F5F0]'
                      : 'text-[#111111] hover:bg-[#E4E0D8]'
                  }`}
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  <span>Cặp dễ nhầm ({data.patterns.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('exercises')}
                  className={`flex-1 min-w-[140px] px-4 py-2.5 text-xs font-mono uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer border-t md:border-t-0 md:border-l border-[#111111] transition-colors ${
                    activeTab === 'exercises'
                      ? 'bg-[#111111] text-[#F6F5F0]'
                      : 'text-[#111111] hover:bg-[#E4E0D8]'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Bài tập ({data.exerciseSets.length})</span>
                </button>
              </div>

              {/* TAB 1: LÝ THUYẾT */}
              {activeTab === 'theory' && (
                <section className="space-y-6">
                  {data.theory.length === 0 ? (
                    <div className="border border-[#111111] bg-[#EFECE6] p-8 text-center text-sm text-[#5A5955]">
                      Chương này chưa có mục lý thuyết riêng.
                    </div>
                  ) : (
                    data.theory.map((entry, idx) => (
                      <TheoryBlockView
                        key={entry.id}
                        entry={entry}
                        index={idx}
                        sectionTitleVi={
                          entry.section
                            ? sectionTitleMap.get(entry.section)
                            : undefined
                        }
                        vocabulary={data.vocabulary}
                        patterns={data.patterns}
                      />
                    ))
                  )}

                  {data.exerciseSets.length > 0 && (
                    <div className="border border-[#111111] bg-[#EFECE6] p-4 sm:p-5 flex items-center justify-between gap-4">
                      <span className="text-xs font-mono uppercase tracking-wider text-[#111111]">
                        {data.exerciseSets.length} bộ bài tập · Chương{' '}
                        {data.chapter.roman}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('exercises')}
                        className="px-5 py-2.5 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer shrink-0"
                      >
                        <span>Làm bài tập</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </section>
              )}

              {/* TAB 2: TỪ VỰNG HỌC THUẬT */}
              {activeTab === 'vocab' && (
                <section className="space-y-4">
                  {data.vocabulary.length === 0 ? (
                    <div className="border border-[#111111] bg-[#EFECE6] p-8 text-center space-y-2">
                      <p className="font-editorial text-lg text-[#111111]">
                        Chương này tập trung vào ngữ pháp &amp; chia dạng động
                        từ
                      </p>
                      <p className="text-xs text-[#5A5955]">
                        Xem mục Lý thuyết hoặc luyện trực tiếp trong phần Bài
                        tập của chương.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="relative w-full sm:w-80">
                          <Search className="w-3.5 h-3.5 text-[#6E6D68] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={vocabSearch}
                            onChange={(e) => setVocabSearch(e.target.value)}
                            placeholder="Tìm từ tiếng Đức hoặc nghĩa tiếng Việt..."
                            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F6F5F0] border border-[#111111] focus:outline-none focus:bg-[#FFFFFF]"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setHideMeanings((v) => !v);
                            setRevealedIds({});
                          }}
                          className={`px-3.5 py-2 text-xs font-mono uppercase tracking-wider border border-[#111111] inline-flex items-center gap-2 cursor-pointer transition-colors ${
                            hideMeanings
                              ? 'bg-[#111111] text-[#F6F5F0]'
                              : 'bg-[#EFECE6] text-[#111111] hover:bg-[#E4E0D8]'
                          }`}
                        >
                          {hideMeanings ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {hideMeanings
                              ? 'Đang ẩn nghĩa (Tự kiểm tra)'
                              : 'Ẩn nghĩa để tự kiểm tra'}
                          </span>
                        </button>
                      </div>

                      <div className="border border-[#111111] bg-[#F6F5F0] divide-y divide-[#111111]/15">
                        {filteredVocab.map((w) => {
                          const isHidden = hideMeanings && !revealedIds[w.id];
                          return (
                            <div
                              key={w.id}
                              className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3 hover:bg-[#EFECE6]/45 transition-colors"
                            >
                              <div className="md:col-span-4 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                                  <span className="px-1.5 py-0.5 border border-[#111111]/40 text-[#5A5955]">
                                    {POS_LABELS[w.pos] ?? w.pos}
                                  </span>
                                </div>
                                <p className="font-editorial text-lg font-semibold text-[#111111]">
                                  {w.article ? (
                                    <span className="font-mono text-xs font-normal text-[#5A5955] mr-1.5">
                                      {w.article}
                                    </span>
                                  ) : null}
                                  {w.lemma}
                                </p>
                                {w.plural && (
                                  <p className="text-xs font-mono text-[#5A5955]">
                                    Pl.: {w.plural}
                                  </p>
                                )}
                                {(w.present || w.preterite || w.perfect) && (
                                  <p className="text-xs font-mono text-[#5A5955]">
                                    {[w.present, w.preterite, w.perfect]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                              </div>

                              <div className="md:col-span-8 space-y-2">
                                {isHidden ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleRevealWord(w.id)}
                                    className="px-3 py-1.5 border border-dashed border-[#111111] bg-[#EFECE6] text-xs font-mono text-[#111111] hover:bg-[#E4E0D8] cursor-pointer"
                                  >
                                    Nhấn để xem nghĩa tiếng Việt
                                  </button>
                                ) : (
                                  <p className="text-sm font-medium text-[#111111]">
                                    {w.meaning_vi}
                                  </p>
                                )}

                                {w.constructions &&
                                  w.constructions.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                      {w.constructions.map((c, idx) => (
                                        <span
                                          key={idx}
                                          className="px-2 py-0.5 bg-[#EFECE6] border border-[#111111]/30 font-mono text-[11px] text-[#111111]"
                                        >
                                          {c}
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                {w.example_de && (
                                  <p className="text-xs sm:text-sm italic text-[#3D3C38] pl-3 border-l-2 border-[#111111]/35">
                                    {w.example_de}
                                  </p>
                                )}

                                {w.note_vi && !isHidden && (
                                  <div className="text-xs text-[#5A5955]">
                                    <FormattedEditorialText text={w.note_vi} />
                                  </div>
                                )}

                                {((w.synonyms && w.synonyms.length > 0) ||
                                  (w.antonyms && w.antonyms.length > 0)) && (
                                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-[#6E6D68]">
                                    {w.synonyms && w.synonyms.length > 0 && (
                                      <span>≈ {w.synonyms.join(', ')}</span>
                                    )}
                                    {w.antonyms && w.antonyms.length > 0 && (
                                      <span>≠ {w.antonyms.join(', ')}</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </section>
              )}

              {/* TAB 3: CẶP TỪ DỄ NHẦM (CONTRAST SETS) */}
              {activeTab === 'patterns' && (
                <section className="space-y-5">
                  {data.patterns.length === 0 ? (
                    <div className="border border-[#111111] bg-[#EFECE6] p-8 text-center text-sm text-[#5A5955]">
                      Chương này không có bộ đối chiếu cặp từ dễ nhầm riêng.
                    </div>
                  ) : (
                    data.patterns.map((pat) => (
                      <article
                        key={pat.id}
                        className="border border-[#111111] bg-[#F6F5F0]"
                      >
                        <div className="bg-[#EFECE6] border-b border-[#111111] px-5 py-3.5">
                          <h3 className="font-editorial text-xl font-semibold text-[#111111]">
                            {pat.title_de}
                          </h3>
                          <p className="text-xs text-[#5A5955]">
                            {pat.title_vi}
                          </p>
                        </div>
                        <div className="p-5 space-y-4">
                          <FormattedEditorialText
                            text={pat.rule_vi}
                            className="text-sm text-[#2E2D29]"
                          />
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {pat.variants.map((variant, vIdx) => (
                              <div
                                key={vIdx}
                                className="border border-[#111111]/30 bg-[#EFECE6]/50 p-3.5 space-y-1.5"
                              >
                                <p className="font-mono text-sm font-semibold text-[#111111]">
                                  {variant.form}
                                </p>
                                <p className="text-xs text-[#2E2D29]">
                                  {variant.meaning_vi}
                                </p>
                                <p className="text-xs italic text-[#4A4944] border-l-2 border-[#111111]/40 pl-2.5">
                                  {variant.example_de}
                                </p>
                                {variant.note_vi && (
                                  <p className="text-[11px] text-[#6E6D68]">
                                    {variant.note_vi}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </article>
                    ))
                  )}
                </section>
              )}

              {/* TAB 4: BÀI TẬP CHƯƠNG */}
              {activeTab === 'exercises' && (
                <section className="border border-[#111111] bg-[#F6F5F0] divide-y divide-[#111111]/15">
                  {data.exerciseSets.map((set, idx) => (
                    <div
                      key={set.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#EFECE6]/55 transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase">
                          <span className="px-2 py-0.5 bg-[#111111] text-[#F6F5F0]">
                            Bài {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="px-2 py-0.5 border border-[#111111] bg-[#EFECE6] text-[#111111]">
                            {EXERCISE_TYPE_LABELS[set.type] ?? set.type}
                          </span>
                        </div>
                        <h3 className="font-editorial text-lg font-semibold text-[#111111]">
                          {set.title_de}
                        </h3>
                        <p className="text-xs font-medium text-[#5A5955]">
                          {set.title_vi}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="text-xs font-mono text-[#5A5955] flex items-center gap-3">
                          <span>{set.item_count} câu</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {set.est_minutes}p
                          </span>
                          {set.userProgress.attemptedItems > 0 && (
                            <span className="text-emerald-800 font-semibold">
                              {set.userProgress.correctItems}/{set.item_count}
                            </span>
                          )}
                        </div>
                        <Link
                          href={`/dsh/practice/${set.id}`}
                          className="px-4 py-2 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>Bắt đầu</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {/* Prev / Next Chapter Footer Bar */}
              <div className="mt-8 pt-5 border-t border-[#111111] flex items-center justify-between gap-4 text-xs font-mono">
                {data.prevChapter ? (
                  <Link
                    href={`/dsh/${data.prevChapter.id}`}
                    className="inline-flex items-center gap-2 text-[#111111] hover:opacity-60"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>
                      Chương {data.prevChapter.roman}:{' '}
                      {data.prevChapter.title_vi}
                    </span>
                  </Link>
                ) : (
                  <span />
                )}

                {data.nextChapter ? (
                  <Link
                    href={`/dsh/${data.nextChapter.id}`}
                    className="inline-flex items-center gap-2 text-[#111111] hover:opacity-60 text-right"
                  >
                    <span>
                      Chương {data.nextChapter.roman}:{' '}
                      {data.nextChapter.title_vi}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <span />
                )}
              </div>
            </>
          )}
        </main>
      </div>

      <SiteFooter />
    </div>
  );
}

export default function DshChapterPage() {
  return (
    <RequireAuth title="Luyện thi DSH / TestDaF">
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex items-center justify-center p-8">
            <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
          </div>
        }
      >
        <DshChapterContent />
      </Suspense>
    </RequireAuth>
  );
}
