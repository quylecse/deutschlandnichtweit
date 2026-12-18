'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  Flame,
  History,
  Loader2,
  Play,
  Shuffle,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import SiteFooter from '../components/SiteFooter';
import CtestAuthGate from '../components/ctest/CtestAuthGate';
import { useCurrentUser } from '../hooks/useAuth';
import {
  useCtestHistory,
  useCtestSets,
  usePracticeFilters,
} from '../hooks/useCtest';
import {
  formatDuration,
  getCtestErrorMessage,
  type ExamProfile,
} from '../types/ctest';

const SCHOOL_PROFILES: Array<{
  id: ExamProfile;
  label: string;
}> = [
  { id: 'hannover_4x25', label: 'Hannover · Hamburg · Kassel · Nordhausen' },
  { id: 'frankfurt_5x25', label: 'Frankfurt (Goethe-Uni) · onSET' },
  { id: 'muenchen_3x25', label: 'München · Heidelberg · Mittelhessen' },
  { id: 'leipzig_2x50', label: 'Leipzig · Halle · KIT · TU Berlin' },
];

const DIFFICULTY_OPTIONS: Array<{
  id: string;
  label: string;
  min?: number;
  max?: number;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'easy', label: 'Dễ (A2)', min: 1, max: 2 },
  { id: 'medium', label: 'Trung bình (B1)', min: 3, max: 3 },
  { id: 'hard', label: 'Khá (B2)', min: 4, max: 4 },
  { id: 'very_hard', label: 'Khó (C1)', min: 5, max: 5 },
];

export default function CtestHubPage() {
  const router = useRouter();
  const { data: user, isLoading: authLoading } = useCurrentUser();

  const [activeTab, setActiveTab] = useState<'exam' | 'practice' | 'history'>(
    'exam',
  );
  const [selectedProfile, setSelectedProfile] =
    useState<ExamProfile>('hannover_4x25');

  // Practice configurator state
  const [practiceTopic, setPracticeTopic] = useState<string>('');
  const [practiceDiff, setPracticeDiff] = useState<string>('all');
  const [practiceCount, setPracticeCount] = useState<1 | 2 | 4>(2);

  const isLoggedIn = Boolean(user);

  const {
    data: sets = [],
    isLoading: setsLoading,
    error: setsError,
  } = useCtestSets(isLoggedIn && activeTab === 'exam', selectedProfile);

  const { data: practiceFilters, isLoading: filtersLoading } =
    usePracticeFilters(isLoggedIn && activeTab === 'practice');

  const { data: overview, isLoading: historyLoading } =
    useCtestHistory(isLoggedIn);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex items-center justify-center p-8">
        <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
      </div>
    );
  }

  if (!user) {
    return <CtestAuthGate />;
  }

  const sampleSet = sets[0] ?? null;

  const handleStartPractice = () => {
    const params = new URLSearchParams();
    params.set('count', String(practiceCount));
    if (practiceTopic) params.set('topic', practiceTopic);
    const diffOpt = DIFFICULTY_OPTIONS.find((d) => d.id === practiceDiff);
    if (diffOpt?.min !== undefined) params.set('minDiff', String(diffOpt.min));
    if (diffOpt?.max !== undefined) params.set('maxDiff', String(diffOpt.max));
    router.push(`/ctest/practice?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex flex-col justify-between">
      <div>
        <header className="sticky top-0 z-40 bg-[#F6F5F0]/95 backdrop-blur-xs border-b border-[#111111]">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between text-xs">
            <Link
              href="/"
              className="font-semibold tracking-[0.14em] uppercase hover:opacity-60"
            >
              Deutschland.Nicht.Weit
            </Link>

            <div className="flex items-center gap-4">
              <Link
                href="/dsh"
                className="text-[#6E6D68] hover:text-[#111111] uppercase tracking-wider hidden sm:inline"
              >
                DSH / TestDaF
              </Link>
              <Link
                href="/studienkollegs"
                className="text-[#6E6D68] hover:text-[#111111] uppercase tracking-wider hidden sm:inline"
              >
                Tra cứu trường
              </Link>
              <Link
                href="/community"
                className="text-[#6E6D68] hover:text-[#111111] uppercase tracking-wider hidden sm:inline"
              >
                Hỏi đáp
              </Link>
              <Link
                href="/account"
                className="text-[#111111] font-medium hover:opacity-60 uppercase tracking-wider"
              >
                {user.email.split('@')[0]}
              </Link>
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
          {/* Header + Primary 3-Mode Switcher */}
          <div className="border-b border-[#111111] pb-5 mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#111111]">
                C-Test
              </h1>
              {overview && overview.totalAttempts > 0 && (
                <span className="text-xs font-mono text-[#6E6D68]">
                  {overview.totalAttempts} lượt · TB{' '}
                  <strong className="text-[#111111]">
                    {overview.averageScorePercent}%
                  </strong>
                  {overview.bestGermanGrade
                    ? ` · Note ${overview.bestGermanGrade.toFixed(1)}`
                    : ''}
                </span>
              )}
            </div>

            <div className="inline-flex border border-[#111111] bg-[#EFECE6] self-start">
              <button
                type="button"
                onClick={() => setActiveTab('exam')}
                className={`px-4 py-2 text-xs font-mono uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  activeTab === 'exam'
                    ? 'bg-[#111111] text-[#F6F5F0]'
                    : 'text-[#111111] hover:bg-[#E4E0D8]'
                }`}
              >
                <Target className="w-3.5 h-3.5" />
                <span>Thi thật</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('practice')}
                className={`px-4 py-2 text-xs font-mono uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer border-l border-[#111111] transition-colors ${
                  activeTab === 'practice'
                    ? 'bg-[#111111] text-[#F6F5F0]'
                    : 'text-[#111111] hover:bg-[#E4E0D8]'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Luyện tập</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-4 py-2 text-xs font-mono uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer border-l border-[#111111] transition-colors ${
                  activeTab === 'history'
                    ? 'bg-[#111111] text-[#F6F5F0]'
                    : 'text-[#111111] hover:bg-[#E4E0D8]'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Lịch sử ({overview?.totalAttempts ?? 0})</span>
              </button>
            </div>
          </div>

          {/* ================================================================
              1. GIAO DIỆN THI THẬT (THEO HÌNH THỨC & ĐỘ KHÓ CÁC TRƯỜNG STK)
             ================================================================ */}
          {activeTab === 'exam' && (
            <>
              <div className="flex flex-wrap gap-2 mb-5">
                {SCHOOL_PROFILES.map((p) => {
                  const active = selectedProfile === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedProfile(p.id)}
                      className={`px-3.5 py-2 text-xs font-mono border border-[#111111] cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111111] text-[#F6F5F0]'
                          : 'bg-[#F6F5F0] text-[#111111] hover:bg-[#EFECE6]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              {sampleSet && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 mb-4 border border-[#111111] bg-[#EFECE6] text-xs font-mono">
                  <span className="font-semibold text-[#111111]">
                    {sampleSet.level} · {sampleSet.textCount}×
                    {Math.round(sampleSet.totalGaps / sampleSet.textCount)} lỗ ·{' '}
                    {sampleSet.timeLimitMinutes} phút · Đạt ≥{' '}
                    {sampleSet.passThresholdPercent}%
                  </span>
                  <span className="text-[#6E6D68]">{sets.length} bộ đề</span>
                </div>
              )}

              {setsLoading ? (
                <div className="py-16 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
                </div>
              ) : setsError ? (
                <div className="p-5 border border-[#111111] bg-[#FAF2EF] text-[#A32A15] text-xs font-mono">
                  {getCtestErrorMessage(
                    setsError instanceof Error ? setsError.message : undefined,
                  )}
                </div>
              ) : (
                <div className="border border-[#111111] bg-[#F6F5F0] divide-y divide-[#111111]/15">
                  {sets.map((set) => {
                    const hasDone = set.userProgress.attemptCount > 0;
                    const best = set.userProgress.bestScorePercent;
                    const bestPassed =
                      best !== null && best >= set.passThresholdPercent;

                    return (
                      <div
                        key={set.id}
                        className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#EFECE6]/60 transition-colors"
                      >
                        <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                          <span className="px-2.5 py-0.5 bg-[#111111] text-[#F6F5F0] text-xs font-mono uppercase shrink-0 self-start">
                            {set.code}
                          </span>
                          <span className="text-xs sm:text-sm text-[#4A4944] truncate">
                            {set.topics.map((t) => t.nameVi).join(' · ')}
                          </span>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                          <div className="w-16 text-left sm:text-right font-mono text-xs">
                            {hasDone ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#111111]">
                                {bestPassed ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                ) : (
                                  <Flame className="w-3.5 h-3.5 text-amber-700" />
                                )}
                                {best}%
                              </span>
                            ) : (
                              <span className="text-[#9A9891]">—</span>
                            )}
                          </div>

                          <Link
                            href={`/ctest/${set.id}?mode=exam`}
                            className="px-4 py-1.5 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Play className="w-3 h-3" />
                            <span>Thi</span>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ================================================================
              2. GIAO DIỆN LUYỆN TẬP (TRỘN NGẪU NHIÊN THEO CHỦ ĐỀ & ĐỘ KHÓ)
             ================================================================ */}
          {activeTab === 'practice' && (
            <section className="border border-[#111111] bg-[#EFECE6] p-5 sm:p-8 space-y-6">
              {filtersLoading ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
                </div>
              ) : (
                <>
                  {/* Độ khó */}
                  <div className="space-y-2.5">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#5A5955] block">
                      Độ khó
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {DIFFICULTY_OPTIONS.map((opt) => {
                        const active = practiceDiff === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPracticeDiff(opt.id)}
                            className={`px-3.5 py-2 text-xs font-mono border border-[#111111] cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#111111] text-[#F6F5F0]'
                                : 'bg-[#F6F5F0] text-[#111111] hover:bg-[#E4E0D8]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Số đoạn văn */}
                  <div className="space-y-2.5">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#5A5955] block">
                      Số đoạn văn
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {([1, 2, 4] as const).map((cnt) => {
                        const active = practiceCount === cnt;
                        return (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setPracticeCount(cnt)}
                            className={`px-4 py-2 text-xs font-mono border border-[#111111] cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#111111] text-[#F6F5F0]'
                                : 'bg-[#F6F5F0] text-[#111111] hover:bg-[#E4E0D8]'
                            }`}
                          >
                            {cnt} đoạn
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Chủ đề */}
                  <div className="space-y-2.5">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#5A5955] block">
                      Chủ đề
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPracticeTopic('')}
                        className={`px-3 py-1.5 text-xs font-mono border border-[#111111] cursor-pointer transition-colors ${
                          practiceTopic === ''
                            ? 'bg-[#111111] text-[#F6F5F0]'
                            : 'bg-[#F6F5F0] text-[#111111] hover:bg-[#E4E0D8]'
                        }`}
                      >
                        Ngẫu nhiên ({practiceFilters?.totalExercises ?? 252})
                      </button>
                      {(practiceFilters?.topics ?? []).map((t) => {
                        const active = practiceTopic === t.slug;
                        return (
                          <button
                            key={t.slug}
                            type="button"
                            onClick={() => setPracticeTopic(t.slug)}
                            className={`px-3 py-1.5 text-xs border border-[#111111] cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#111111] text-[#F6F5F0]'
                                : 'bg-[#F6F5F0] text-[#111111] hover:bg-[#E4E0D8]'
                            }`}
                          >
                            {t.nameVi}{' '}
                            <span
                              className={`font-mono text-[10px] ${
                                active ? 'text-[#C8C5BC]' : 'text-[#6E6D68]'
                              }`}
                            >
                              ({t.count})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Start Button */}
                  <div className="pt-4 border-t border-[#111111]/20">
                    <button
                      type="button"
                      onClick={handleStartPractice}
                      className="px-6 py-3 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Shuffle className="w-4 h-4" />
                      <span>Trộn đề & Bắt đầu</span>
                    </button>
                  </div>
                </>
              )}
            </section>
          )}

          {/* ================================================================
              3. LỊCH SỬ LÀM BÀI
             ================================================================ */}
          {activeTab === 'history' && (
            <section>
              {historyLoading ? (
                <div className="py-16 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
                </div>
              ) : !overview || overview.attempts.length === 0 ? (
                <div className="border border-[#111111] bg-[#EFECE6] p-10 text-center space-y-4">
                  <h2 className="font-editorial text-xl">Chưa có bài làm</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('exam')}
                    className="px-5 py-2.5 bg-[#111111] text-[#F6F5F0] text-xs font-mono uppercase tracking-wider cursor-pointer"
                  >
                    Chọn bộ đề
                  </button>
                </div>
              ) : (
                <div className="border border-[#111111] bg-[#F6F5F0] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#EFECE6] border-b border-[#111111] font-mono text-[10px] uppercase tracking-wider text-[#5A5955]">
                        <th className="py-3 px-4">Mã đề</th>
                        <th className="py-3 px-4">Chế độ</th>
                        <th className="py-3 px-4">Điểm</th>
                        <th className="py-3 px-4">Note</th>
                        <th className="py-3 px-4">Thời gian</th>
                        <th className="py-3 px-4">Kết quả</th>
                        <th className="py-3 px-4 text-right">So sánh</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#111111]/15">
                      {overview.attempts.map((att) => (
                        <tr
                          key={att.id}
                          className="hover:bg-[#EFECE6]/50 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono font-semibold">
                            {att.examSetCode}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] uppercase">
                            {att.mode === 'exam' ? 'Thi thật' : 'Luyện tập'}
                          </td>
                          <td className="py-3 px-4 font-mono">
                            <strong>{att.scorePercent}%</strong>{' '}
                            <span className="text-[#6E6D68]">
                              ({att.correctGaps}/{att.totalGaps})
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold">
                            {att.germanGrade.toFixed(1)}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#5A5955]">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDuration(att.durationSeconds)}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {att.passed ? (
                              <span className="inline-flex items-center gap-1 text-emerald-800 bg-emerald-100 border border-emerald-800/30 px-2 py-0.5 font-mono text-[10px] uppercase">
                                <CheckCircle2 className="w-3 h-3" />
                                Đạt
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#A32A15] bg-[#FAF2EF] border border-[#A32A15]/30 px-2 py-0.5 font-mono text-[10px] uppercase">
                                <XCircle className="w-3 h-3" />
                                Chưa đạt
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Link
                              href={`/ctest/${att.examSetId}?attemptId=${att.id}`}
                              className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-[#111111] underline underline-offset-4 hover:opacity-60"
                            >
                              <TrendingUp className="w-3 h-3" />
                              <span>Xem</span>
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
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
