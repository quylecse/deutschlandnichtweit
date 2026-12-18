'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import SiteFooter from '../../../components/SiteFooter';
import DshHeader from '../../../components/dsh/DshHeader';
import FormattedEditorialText from '../../../components/dsh/FormattedEditorialText';
import RequireAuth from '../../../components/auth/RequireAuth';
import {
  useCheckDshItem,
  useDshExerciseSet,
  useSubmitDshSet,
} from '../../../hooks/useDsh';
import {
  EXERCISE_TYPE_LABELS,
  getDshErrorMessage,
  type ExerciseType,
  type ItemCheckResult,
  type SetCheckResult,
} from '../../../types/dsh';

const GERMAN_CHARS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'] as const;

const LONG_TEXT_TYPES: ReadonlySet<ExerciseType> = new Set([
  'translation_vi_de',
  'sentence_building',
  'negation_rewrite',
]);

function DshPracticeSetContent() {
  const params = useParams<{ setId: string }>();
  const setId = params?.setId ?? '';

  const { data: setData, isLoading, error } = useDshExerciseSet(setId);
  const checkItemMutation = useCheckDshItem();
  const submitSetMutation = useSubmitDshSet(setId);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [hintsOpen, setHintsOpen] = useState<Record<string, boolean>>({});
  const [itemResults, setItemResults] = useState<
    Record<string, ItemCheckResult>
  >({});
  const [setSummary, setSetSummary] = useState<SetCheckResult | null>(null);
  const [checkingItemId, setCheckingItemId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleAnswerChange = (itemId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [itemId]: value }));
    setActionError(null);
  };

  const handleAppendChar = (itemId: string, ch: string) => {
    setAnswers((prev) => ({ ...prev, [itemId]: `${prev[itemId] ?? ''}${ch}` }));
  };

  const handleCheckSingle = async (itemId: string) => {
    setActionError(null);
    setCheckingItemId(itemId);
    try {
      const result = await checkItemMutation.mutateAsync({
        itemId,
        response: answers[itemId] ?? '',
      });
      setItemResults((prev) => ({ ...prev, [itemId]: result }));
    } catch (err) {
      setActionError(
        getDshErrorMessage(err instanceof Error ? err.message : undefined),
      );
    } finally {
      setCheckingItemId(null);
    }
  };

  const handleSubmitAll = async () => {
    if (!setData) return;
    setActionError(null);
    try {
      const payload: Record<string, string> = {};
      for (const item of setData.items) {
        payload[item.id] = answers[item.id] ?? '';
      }
      const res = await submitSetMutation.mutateAsync(payload);
      setSetSummary(res);
      const map: Record<string, ItemCheckResult> = {};
      for (const r of res.results) {
        map[r.item_id] = r;
      }
      setItemResults(map);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setActionError(
        getDshErrorMessage(err instanceof Error ? err.message : undefined),
      );
    }
  };

  const handleReset = () => {
    setAnswers({});
    setItemResults({});
    setSetSummary(null);
    setHintsOpen({});
    setActionError(null);
  };

  const answeredCount = setData
    ? setData.items.filter((i) => (answers[i.id] ?? '').trim().length > 0)
        .length
    : 0;

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex flex-col justify-between">
      <div>
        <DshHeader />

        <main className="max-w-4xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
          {isLoading ? (
            <div className="py-24 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
            </div>
          ) : error || !setData ? (
            <div className="space-y-4">
              <Link
                href="/dsh"
                className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#5A5955] hover:text-[#111111]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại DSH / TestDaF</span>
              </Link>
              <div className="p-6 border border-[#111111] bg-[#FAF2EF] text-[#A32A15] text-xs font-mono">
                {getDshErrorMessage(
                  error instanceof Error ? error.message : 'WS_SET_NOT_FOUND',
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Breadcrumb */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                <Link
                  href={`/dsh/${setData.chapter}?tab=exercises`}
                  className="inline-flex items-center gap-1.5 uppercase tracking-wider text-[#5A5955] hover:text-[#111111]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>
                    Chương {setData.chapterRoman}: {setData.chapterTitleDe}
                  </span>
                </Link>
                <Link
                  href={`/dsh/${setData.chapter}?tab=theory`}
                  className="inline-flex items-center gap-1.5 uppercase tracking-wider text-[#111111] underline underline-offset-4 hover:opacity-60"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Xem lại lý thuyết</span>
                </Link>
              </div>

              {/* Set Header */}
              <section className="border border-[#111111] bg-[#EFECE6] p-5 sm:p-6 mb-6 space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase">
                  <span className="px-2 py-0.5 border border-[#111111] bg-[#F6F5F0] text-[#111111]">
                    {EXERCISE_TYPE_LABELS[setData.type] ?? setData.type}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#5A5955]">
                    <Clock className="w-3 h-3" />~{setData.est_minutes} phút ·{' '}
                    {setData.item_count} câu
                  </span>
                </div>

                <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#111111]">
                  {setData.title_de}
                </h1>
                <p className="text-xs text-[#5A5955]">
                  {setData.title_vi}
                </p>

                <div className="pt-2 border-t border-[#111111]/20 space-y-1">
                  <p className="text-sm text-[#111111] font-medium">
                    {setData.instructions_de}
                  </p>
                  <p className="text-xs text-[#5A5955]">
                    {setData.instructions_vi}
                  </p>
                </div>

                {/* Progress bar */}
                <div className="pt-2 flex items-center justify-between gap-4 text-[11px] font-mono text-[#5A5955]">
                  <span>
                    Đã trả lời: <strong className="text-[#111111]">{answeredCount}</strong> /{' '}
                    {setData.item_count} câu
                  </span>
                  <div className="flex-1 max-w-xs h-1.5 bg-[#D8D4C9] border border-[#111111]/30">
                    <div
                      className="h-full bg-[#111111] transition-all"
                      style={{
                        width: `${
                          setData.item_count === 0
                            ? 0
                            : Math.round(
                                (answeredCount / setData.item_count) * 100,
                              )
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </section>

              {/* Result Summary Banner after full submit */}
              {setSummary && (
                <section className="border-2 border-[#111111] bg-[#F6F5F0] p-5 sm:p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#5A5955]">
                      Kết quả chấm điểm
                    </p>
                    <div className="flex items-baseline gap-3">
                      <span className="font-editorial text-4xl font-semibold text-[#111111]">
                        {setSummary.scorePercent}%
                      </span>
                      <span className="text-xs font-mono text-[#4A4944]">
                        Đúng {setSummary.correct}/{setSummary.total}
                        {setSummary.partial > 0
                          ? ` · Đúng một phần ${setSummary.partial}`
                          : ''}
                        {setSummary.wrong > 0
                          ? ` · Sai ${setSummary.wrong}`
                          : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="px-4 py-2 border border-[#111111] bg-[#EFECE6] text-[#111111] hover:bg-[#E4E0D8] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Làm lại</span>
                    </button>
                    {setData.nextSetId && (
                      <Link
                        href={`/dsh/practice/${setData.nextSetId}`}
                        className="px-4 py-2 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5"
                      >
                        <span>Bài tiếp theo</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                </section>
              )}

              {actionError && (
                <div className="p-4 mb-5 border border-[#111111] bg-[#FAF2EF] text-[#A32A15] text-xs font-mono">
                  {actionError}
                </div>
              )}

              {/* Exercise Items List */}
              <div className="space-y-4">
                {setData.items.map((item, idx) => {
                  const isMcq = item.options.length > 0;
                  const isLongText = LONG_TEXT_TYPES.has(setData.type);
                  const currentValue = answers[item.id] ?? '';
                  const result = itemResults[item.id];
                  const hintVisible = Boolean(hintsOpen[item.id]);

                  return (
                    <article
                      key={item.id}
                      className={`border border-[#111111] bg-[#F6F5F0] p-4 sm:p-5 space-y-3.5 ${
                        result?.status === 'correct'
                          ? 'border-l-4 border-l-emerald-700'
                          : result?.status === 'partial'
                            ? 'border-l-4 border-l-amber-600'
                            : result?.status === 'wrong'
                              ? 'border-l-4 border-l-[#A32A15]'
                              : ''
                      }`}
                    >
                      {/* Question Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className="px-2 py-0.5 bg-[#111111] text-[#F6F5F0] font-mono text-[11px] shrink-0 mt-0.5">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <p className="text-sm sm:text-base font-medium text-[#111111] leading-relaxed">
                            {item.prompt}
                          </p>
                        </div>

                        {item.hint && (
                          <button
                            type="button"
                            onClick={() =>
                              setHintsOpen((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }))
                            }
                            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono border border-[#111111]/40 text-[#5A5955] hover:text-[#111111] hover:border-[#111111] cursor-pointer"
                            title="Xem gợi ý"
                          >
                            <HelpCircle className="w-3 h-3" />
                            <span>Gợi ý</span>
                          </button>
                        )}
                      </div>

                      {hintVisible && item.hint && (
                        <div className="px-3 py-2 bg-[#EFECE6] border border-[#111111]/25 text-xs font-mono text-[#3D3C38]">
                          Gợi ý: {item.hint}
                        </div>
                      )}

                      {/* Answer Input */}
                      {isMcq ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {item.options.map((opt) => {
                            const selected = currentValue === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleAnswerChange(item.id, opt)}
                                className={`text-left px-3.5 py-2.5 text-sm border border-[#111111] cursor-pointer transition-colors ${
                                  selected
                                    ? 'bg-[#111111] text-[#F6F5F0] font-medium'
                                    : 'bg-[#F6F5F0] text-[#111111] hover:bg-[#EFECE6]'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {isLongText ? (
                            <textarea
                              rows={2}
                              value={currentValue}
                              onChange={(e) =>
                                handleAnswerChange(item.id, e.target.value)
                              }
                              placeholder="Nhập câu tiếng Đức của bạn..."
                              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#111111] text-[#111111] placeholder:text-[#8A8880] focus:outline-none"
                            />
                          ) : (
                            <input
                              type="text"
                              value={currentValue}
                              onChange={(e) =>
                                handleAnswerChange(item.id, e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleCheckSingle(item.id);
                                }
                              }}
                              placeholder="Nhập đáp án tiếng Đức..."
                              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#111111] text-[#111111] placeholder:text-[#8A8880] focus:outline-none"
                            />
                          )}

                          {/* German Umlaut Helper */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[10px] font-mono text-[#6E6D68] mr-1">
                                Ký tự Đức:
                              </span>
                              {GERMAN_CHARS.map((ch) => (
                                <button
                                  key={ch}
                                  type="button"
                                  onClick={() => handleAppendChar(item.id, ch)}
                                  className="w-7 h-7 border border-[#111111]/40 bg-[#EFECE6] hover:bg-[#111111] hover:text-[#F6F5F0] font-mono text-xs cursor-pointer transition-colors"
                                >
                                  {ch}
                                </button>
                              ))}
                            </div>

                            <button
                              type="button"
                              disabled={checkingItemId === item.id}
                              onClick={() => void handleCheckSingle(item.id)}
                              className="px-3 py-1.5 border border-[#111111] bg-[#EFECE6] hover:bg-[#111111] hover:text-[#F6F5F0] text-[11px] font-mono uppercase tracking-wider cursor-pointer disabled:opacity-50 transition-colors"
                            >
                              {checkingItemId === item.id
                                ? 'Đang chấm...'
                                : 'Kiểm tra câu này'}
                            </button>
                          </div>
                        </div>
                      )}

                      {isMcq && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={checkingItemId === item.id}
                            onClick={() => void handleCheckSingle(item.id)}
                            className="px-3 py-1.5 border border-[#111111] bg-[#EFECE6] hover:bg-[#111111] hover:text-[#F6F5F0] text-[11px] font-mono uppercase tracking-wider cursor-pointer disabled:opacity-50 transition-colors"
                          >
                            {checkingItemId === item.id
                              ? 'Đang chấm...'
                              : 'Kiểm tra câu này'}
                          </button>
                        </div>
                      )}

                      {/* Graded Feedback Panel */}
                      {result && (
                        <div
                          className={`p-3.5 border text-xs space-y-1.5 ${
                            result.status === 'correct'
                              ? 'bg-emerald-50 border-emerald-800/40 text-emerald-950'
                              : result.status === 'partial'
                                ? 'bg-amber-50 border-amber-700/40 text-amber-950'
                                : 'bg-[#FAF2EF] border-[#A32A15]/40 text-[#5C170B]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 font-mono uppercase font-semibold">
                            {result.status === 'correct' ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                <span>Chính xác</span>
                              </>
                            ) : result.status === 'partial' ? (
                              <>
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                                <span>Đúng một phần (khớp từ khóa)</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5 text-[#A32A15]" />
                                <span>Chưa chính xác</span>
                              </>
                            )}
                          </div>

                          <p>
                            <span className="font-mono uppercase text-[10px] opacity-75 mr-1.5">
                              Đáp án chuẩn:
                            </span>
                            <strong className="font-mono text-sm">
                              {result.reference_answer}
                            </strong>
                          </p>

                          {result.accepted.length > 0 && (
                            <p className="text-[11px] opacity-90">
                              <span className="font-mono uppercase text-[10px] opacity-75 mr-1.5">
                                Biến thể chấp nhận:
                              </span>
                              {result.accepted.join(' · ')}
                            </p>
                          )}

                          {result.explanation_vi && (
                            <div className="pt-1.5 border-t border-current/15">
                              <FormattedEditorialText text={result.explanation_vi} />
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Bottom Action Bar */}
              <div className="mt-6 pt-5 border-t border-[#111111] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-xs font-mono">
                  {setData.prevSetId && (
                    <Link
                      href={`/dsh/practice/${setData.prevSetId}`}
                      className="inline-flex items-center gap-1.5 text-[#5A5955] hover:text-[#111111]"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Bài trước</span>
                    </Link>
                  )}
                  {setData.nextSetId && (
                    <Link
                      href={`/dsh/practice/${setData.nextSetId}`}
                      className="inline-flex items-center gap-1.5 text-[#5A5955] hover:text-[#111111]"
                    >
                      <span>Bài tiếp theo</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-4 py-2.5 border border-[#111111] bg-[#EFECE6] hover:bg-[#E4E0D8] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Làm lại</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitSetMutation.isPending}
                    onClick={() => void handleSubmitAll()}
                    className="px-6 py-2.5 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {submitSetMutation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Nộp toàn bộ bài</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      <SiteFooter />
    </div>
  );
}

export default function DshPracticeSetPage() {
  return (
    <RequireAuth title="Luyện thi DSH / TestDaF">
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex items-center justify-center p-8">
            <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
          </div>
        }
      >
        <DshPracticeSetContent />
      </Suspense>
    </RequireAuth>
  );
}
