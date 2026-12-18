'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Loader2,
  PenTool,
  Search,
} from 'lucide-react';
import SiteFooter from '../components/SiteFooter';
import DshHeader from '../components/dsh/DshHeader';
import RequireAuth from '../components/auth/RequireAuth';
import { useDshExerciseSets, useDshOverview } from '../hooks/useDsh';
import {
  EXERCISE_TYPE_LABELS,
  getDshErrorMessage,
  type CefrLevel,
  type ExerciseType,
} from '../types/dsh';

const LEVELS: Array<'ALL' | CefrLevel> = ['ALL', 'A2', 'B1', 'B2', 'C1'];

function DshHubContent() {
  const [activeTab, setActiveTab] = useState<'chapters' | 'exercises'>(
    'chapters',
  );
  const [levelFilter, setLevelFilter] = useState<'ALL' | CefrLevel>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [chapterFilter, setChapterFilter] = useState<string>('');

  const {
    data: overview,
    isLoading: overviewLoading,
    error: overviewError,
  } = useDshOverview();

  const {
    data: exerciseSets = [],
    isLoading: setsLoading,
    error: setsError,
  } = useDshExerciseSets({
    level: levelFilter === 'ALL' ? undefined : levelFilter,
    type: typeFilter || undefined,
    chapter: chapterFilter || undefined,
  });

  const filteredChapters = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    return overview.chapters.filter((ch) => {
      if (levelFilter !== 'ALL' && !ch.level_range.includes(levelFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        ch.title_de.toLowerCase().includes(q) ||
        ch.title_vi.toLowerCase().includes(q) ||
        ch.focus_vi.toLowerCase().includes(q) ||
        ch.roman.toLowerCase().includes(q)
      );
    });
  }, [overview, levelFilter, searchQuery]);

  const filteredExerciseSets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return exerciseSets;
    return exerciseSets.filter(
      (s) =>
        s.title_de.toLowerCase().includes(q) ||
        s.title_vi.toLowerCase().includes(q) ||
        s.chapterTitleVi.toLowerCase().includes(q) ||
        (EXERCISE_TYPE_LABELS[s.type] ?? s.type).toLowerCase().includes(q),
    );
  }, [exerciseSets, searchQuery]);

  const availableTypes = useMemo(() => {
    const types = new Set<ExerciseType>();
    for (const s of exerciseSets) {
      types.add(s.type);
    }
    return [...types];
  }, [exerciseSets]);

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex flex-col justify-between">
      <div>
        <DshHeader />

        <main className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
          {/* Masthead + Mode Switcher */}
          <div className="border-b border-[#111111] pb-5 mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#6E6D68]">
                Schriftsprache A2–C1 · DSH / TestDaF / FSP
              </p>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#111111]">
                Luyện thi DSH &amp; TestDaF
              </h1>
            </div>

            <div className="inline-flex border border-[#111111] bg-[#EFECE6] self-start shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('chapters')}
                className={`px-4 py-2 text-xs font-mono uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  activeTab === 'chapters'
                    ? 'bg-[#111111] text-[#F6F5F0]'
                    : 'text-[#111111] hover:bg-[#E4E0D8]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Lộ trình ({overview?.stats.chapters ?? 18})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('exercises')}
                className={`px-4 py-2 text-xs font-mono uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer border-l border-[#111111] transition-colors ${
                  activeTab === 'exercises'
                    ? 'bg-[#111111] text-[#F6F5F0]'
                    : 'text-[#111111] hover:bg-[#E4E0D8]'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Bài tập ({overview?.stats.exerciseSets ?? 67})</span>
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div className="flex flex-wrap items-center gap-1.5">
              {LEVELS.map((lvl) => {
                const active = levelFilter === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    className={`px-3 py-1.5 text-xs font-mono border border-[#111111] cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#111111] text-[#F6F5F0]'
                        : 'bg-[#F6F5F0] text-[#111111] hover:bg-[#EFECE6]'
                    }`}
                  >
                    {lvl === 'ALL' ? 'Tất cả trình độ' : lvl}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-[#6E6D68] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'chapters'
                    ? 'Tìm chương, chủ điểm...'
                    : 'Tìm bộ bài tập, dạng bài...'
                }
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#F6F5F0] border border-[#111111] text-[#111111] placeholder:text-[#8A8880] focus:outline-none focus:bg-[#FFFFFF]"
              />
            </div>
          </div>

          {/* ================================================================
              TAB 1: 18 CHƯƠNG LỘ TRÌNH (LÝ THUYẾT + TỪ VỰNG + BÀI TẬP)
             ================================================================ */}
          {activeTab === 'chapters' && (
            <>
              {overviewLoading ? (
                <div className="py-20 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
                </div>
              ) : overviewError ? (
                <div className="p-5 border border-[#111111] bg-[#FAF2EF] text-[#A32A15] text-xs font-mono">
                  {getDshErrorMessage(
                    overviewError instanceof Error
                      ? overviewError.message
                      : undefined,
                  )}
                </div>
              ) : filteredChapters.length === 0 ? (
                <div className="border border-[#111111] bg-[#EFECE6] p-10 text-center text-sm text-[#5A5955]">
                  Không có chương nào khớp với bộ lọc hiện tại.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 border-t border-l border-[#111111] bg-[#F6F5F0]">
                  {filteredChapters.map((ch) => (
                    <Link
                      key={ch.id}
                      href={`/dsh/${ch.id}`}
                      className="group p-4 sm:p-5 border-r border-b border-[#111111] flex flex-col justify-between gap-4 hover:bg-[#EFECE6] transition-colors"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <span className="font-editorial text-xl font-semibold text-[#111111] w-9 shrink-0 leading-none pt-0.5">
                          {ch.roman}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <h2 className="font-editorial text-lg font-semibold text-[#111111] leading-snug group-hover:underline underline-offset-4">
                            {ch.title_de}
                          </h2>
                          <p className="text-xs text-[#5A5955] truncate">
                            {ch.title_vi}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 pl-12">
                        <div className="flex items-center gap-2.5 flex-1 max-w-[200px]">
                          <div className="flex-1 h-1 bg-[#DCD8CE]">
                            <div
                              className="h-full bg-[#111111] transition-all"
                              style={{
                                width: `${ch.userProgress.completionPercent}%`,
                              }}
                            />
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#5A5955] shrink-0">
                            {ch.userProgress.completionPercent === 100 && (
                              <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                            )}
                            {ch.userProgress.completionPercent}%
                          </span>
                        </div>

                        <ArrowRight className="w-4 h-4 text-[#111111] opacity-40 group-hover:opacity-100 group-hover:translate-x-1 transition-all shrink-0" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ================================================================
              TAB 2: NGÂN HÀNG 67 BỘ BÀI TẬP
             ================================================================ */}
          {activeTab === 'exercises' && (
            <section className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-[#111111] bg-[#EFECE6] p-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-[#5A5955] mb-1">
                    Lọc theo chương
                  </label>
                  <select
                    value={chapterFilter}
                    onChange={(e) => setChapterFilter(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#F6F5F0] border border-[#111111] text-[#111111] focus:outline-none"
                  >
                    <option value="">Tất cả 18 chương</option>
                    {(overview?.chapters ?? []).map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.roman}. {ch.title_de} ({ch.title_vi})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-[#5A5955] mb-1">
                    Lọc theo dạng bài
                  </label>
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#F6F5F0] border border-[#111111] text-[#111111] focus:outline-none"
                  >
                    <option value="">Tất cả dạng bài</option>
                    {availableTypes.map((t) => (
                      <option key={t} value={t}>
                        {EXERCISE_TYPE_LABELS[t] ?? t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {setsLoading ? (
                <div className="py-16 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
                </div>
              ) : setsError ? (
                <div className="p-5 border border-[#111111] bg-[#FAF2EF] text-[#A32A15] text-xs font-mono">
                  {getDshErrorMessage(
                    setsError instanceof Error ? setsError.message : undefined,
                  )}
                </div>
              ) : filteredExerciseSets.length === 0 ? (
                <div className="border border-[#111111] bg-[#EFECE6] p-10 text-center text-sm text-[#5A5955]">
                  Không tìm thấy bộ bài tập phù hợp.
                </div>
              ) : (
                <div className="border border-[#111111] bg-[#F6F5F0] divide-y divide-[#111111]/15">
                  {filteredExerciseSets.map((set) => (
                    <div
                      key={set.id}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#EFECE6]/55 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase">
                          <span className="px-2 py-0.5 border border-[#111111] bg-[#EFECE6] text-[#111111]">
                            {EXERCISE_TYPE_LABELS[set.type] ?? set.type}
                          </span>
                          <span className="text-[#6E6D68]">
                            Chương {set.chapterRoman} · {set.chapterTitleVi}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-[#111111]">
                          {set.title_de}
                        </p>
                        <p className="text-xs text-[#6E6D68]">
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
                          className="px-4 py-1.5 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>Làm bài</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      <SiteFooter />
    </div>
  );
}

export default function DshHubPage() {
  return (
    <RequireAuth title="Luyện thi DSH / TestDaF">
      <DshHubContent />
    </RequireAuth>
  );
}
