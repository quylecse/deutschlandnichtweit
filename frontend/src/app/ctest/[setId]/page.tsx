'use client';

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
} from 'lucide-react';
import SiteFooter from '../../components/SiteFooter';
import CtestAuthGate from '../../components/ctest/CtestAuthGate';
import CtestResultComparison from '../../components/ctest/CtestResultComparison';
import { useCurrentUser } from '../../hooks/useAuth';
import {
  useAttemptDetail,
  useStartExamSet,
  useSubmitExamAttempt,
} from '../../hooks/useCtest';
import {
  decodeExamPayload,
  formatDuration,
  getCtestErrorMessage,
  type ClientExamText,
  type SubmitAttemptResponse,
} from '../../types/ctest';

const GERMAN_CHARS = ['ä', 'ö', 'ü', 'ß'];

function CtestExamRoomContent() {
  const params = useParams<{ setId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const setId = params?.setId ?? '';
  const attemptIdParam = searchParams?.get('attemptId') || null;

  const { data: user, isLoading: authLoading } = useCurrentUser();
  const isLoggedIn = Boolean(user);

  const [submittedResult, setSubmittedResult] =
    useState<SubmitAttemptResponse | null>(null);
  const [answers, setAnswers] = useState<
    Record<string, Record<string, string>>
  >({});
  const [activeTextIdx, setActiveTextIdx] = useState<number>(1);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const autoSubmittedRef = useRef<boolean>(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const focusedInputRef = useRef<{
    textIndex: number;
    order: number;
    el: HTMLInputElement;
  } | null>(null);

  const {
    data: historyDetail,
    isLoading: historyDetailLoading,
    error: historyDetailError,
  } = useAttemptDetail(attemptIdParam, isLoggedIn && Boolean(attemptIdParam));

  const shouldFetchExam = isLoggedIn && !attemptIdParam && !submittedResult;
  const {
    data: examData,
    isLoading: examLoading,
    error: examError,
    refetch: refetchExam,
  } = useStartExamSet(setId, shouldFetchExam);

  const submitMutation = useSubmitExamAttempt(setId);

  const decodedTexts: ClientExamText[] = useMemo(() => {
    if (!examData) return [];
    try {
      return decodeExamPayload(examData.nonce, examData.payload);
    } catch {
      return [];
    }
  }, [examData]);

  const timeLimitSeconds = (examData?.set.timeLimitMinutes ?? 25) * 60;
  const remainingSeconds = Math.max(0, timeLimitSeconds - elapsedSeconds);

  const totalGaps = useMemo(
    () => decodedTexts.reduce((sum, t) => sum + t.gapCount, 0),
    [decodedTexts],
  );

  const filledGaps = useMemo(() => {
    let count = 0;
    for (const textMap of Object.values(answers)) {
      for (const val of Object.values(textMap)) {
        if (val.trim().length > 0) count += 1;
      }
    }
    return count;
  }, [answers]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      if (!ctrlOrMeta) return;
      const key = e.key.toLowerCase();
      if (key === 'p' || key === 's' || key === 'u') {
        e.preventDefault();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if ((key === 'c' || key === 'a') && tag !== 'INPUT') {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const performSubmit = useCallback(
    async (finalElapsed: number) => {
      if (submitMutation.isPending || submittedResult) return;
      setShowConfirmModal(false);
      setSubmitError(null);
      try {
        const res = await submitMutation.mutateAsync({
          mode: 'exam',
          durationSeconds: finalElapsed,
          answers,
        });
        setSubmittedResult(res);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        setSubmitError(
          getCtestErrorMessage(err instanceof Error ? err.message : undefined),
        );
      }
    },
    [answers, submitMutation, submittedResult],
  );

  useEffect(() => {
    if (!examData || submittedResult || attemptIdParam) return;

    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next >= timeLimitSeconds && !autoSubmittedRef.current) {
          autoSubmittedRef.current = true;
          void performSubmit(timeLimitSeconds);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [examData, submittedResult, attemptIdParam, timeLimitSeconds, performSubmit]);

  const switchText = (nextIdx: number) => {
    setActiveTextIdx(nextIdx);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGapChange = (textIndex: number, order: number, value: string) => {
    const textKey = String(textIndex);
    const ordKey = String(order);
    setAnswers((prev) => ({
      ...prev,
      [textKey]: {
        ...(prev[textKey] ?? {}),
        [ordKey]: value,
      },
    }));
  };

  const handleInsertGermanChar = (char: string) => {
    const focused = focusedInputRef.current;
    if (!focused) return;
    const { textIndex, order, el } = focused;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const nextVal = el.value.slice(0, start) + char + el.value.slice(end);
    handleGapChange(textIndex, order, nextVal);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + 1, start + 1);
    });
  };

  const handleRetryExam = () => {
    setSubmittedResult(null);
    setAnswers({});
    setElapsedSeconds(0);
    setActiveTextIdx(1);
    autoSubmittedRef.current = false;
    if (attemptIdParam) {
      router.replace(`/ctest/${setId}?mode=exam`);
    } else {
      void refetchExam();
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F6F5F0] flex items-center justify-center p-8">
        <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
      </div>
    );
  }

  if (!user) {
    return <CtestAuthGate />;
  }

  const displayResult = submittedResult ?? historyDetail ?? null;
  const activeText =
    decodedTexts.find((t) => t.textIndex === activeTextIdx) ?? decodedTexts[0];

  const isLowTime = remainingSeconds <= 300;
  const isCriticalTime = remainingSeconds <= 60;
  const progressPercent =
    totalGaps === 0 ? 0 : Math.round((filledGaps / totalGaps) * 100);

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#111111] flex flex-col justify-between">
      <div>
        <header className="sticky top-0 z-40 bg-[#F6F5F0]/95 backdrop-blur-xs border-b border-[#111111]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-13 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/ctest"
                className="inline-flex items-center gap-1.5 text-[#6E6D68] hover:text-[#111111] font-mono uppercase tracking-wider shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>C-Test</span>
              </Link>
              <span className="text-[#D6D4CC]">|</span>
              <span className="font-mono font-semibold truncate">
                {displayResult?.examSetCode ?? examData?.set.code ?? setId}
              </span>
            </div>

            {!displayResult && examData && (
              <span className="text-[11px] font-mono text-[#6E6D68]">
                {examData.set.level} · Đạt ≥ {examData.set.passThresholdPercent}%
              </span>
            )}
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
          {(examLoading || historyDetailLoading) && (
            <div className="h-[580px] border border-[#111111] bg-[#FAF9F5] flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
            </div>
          )}

          {(examError || historyDetailError) && (
            <div className="border border-[#111111] bg-[#FAF2EF] p-6 text-center space-y-3">
              <AlertTriangle className="w-6 h-6 mx-auto text-[#A32A15]" />
              <p className="text-sm text-[#A32A15]">
                {getCtestErrorMessage(
                  (examError ?? historyDetailError) instanceof Error
                    ? (examError ?? historyDetailError)?.message
                    : undefined,
                )}
              </p>
              <Link
                href="/ctest"
                className="inline-block px-4 py-2 bg-[#111111] text-[#F6F5F0] text-xs font-mono uppercase tracking-wider"
              >
                Kho bộ đề
              </Link>
            </div>
          )}

          {displayResult && (
            <CtestResultComparison
              result={displayResult}
              onRetryExam={
                displayResult.examSetId !== 'practice-mix'
                  ? handleRetryExam
                  : undefined
              }
            />
          )}

          {!displayResult && examData && decodedTexts.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-5 items-start">
              {/* LEFT: Fixed-Size Protected Exam Paper */}
              <div className="min-w-0 space-y-3">
                {submitError && (
                  <div className="p-3 border border-[#A32A15] bg-[#FAF2EF] text-[#A32A15] text-xs font-mono">
                    {submitError}
                  </div>
                )}

                {activeText && (
                  <section
                    className="relative h-[560px] sm:h-[620px] flex flex-col overflow-hidden border border-[#111111] bg-[#FAF9F5] ctest-protected select-none"
                    onContextMenu={(e) => e.preventDefault()}
                    onCopy={(e) => e.preventDefault()}
                    onCut={(e) => e.preventDefault()}
                    onDragStart={(e) => e.preventDefault()}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute inset-0 overflow-hidden opacity-[0.04] flex flex-wrap gap-16 items-center justify-center -rotate-12 scale-110"
                    >
                      {Array.from({ length: 12 }).map((_, i) => (
                        <span
                          key={i}
                          className="font-mono text-xs uppercase tracking-[0.22em] text-[#111111] whitespace-nowrap"
                        >
                          {examData.watermark} · {examData.set.code}
                        </span>
                      ))}
                    </div>

                    <div className="relative z-10 shrink-0 px-5 sm:px-7 py-3.5 border-b border-[#111111]/15 bg-[#FAF9F5]/95 flex items-center justify-between gap-2">
                      <h2 className="font-editorial text-lg sm:text-xl font-semibold text-[#111111]">
                        {activeText.label} · {activeText.topicNameDe}
                      </h2>
                    </div>

                    <div
                      ref={scrollRef}
                      className="relative z-10 flex-1 overflow-y-auto px-5 sm:px-7 py-5 text-[17px] sm:text-[18px] leading-[2.45] text-[#111111] whitespace-pre-wrap"
                    >
                      {activeText.segments.map((seg, idx) => {
                        if (seg.type === 'text') {
                          return <span key={`t-${idx}`}>{seg.value}</span>;
                        }

                        const currentVal =
                          answers[String(activeText.textIndex)]?.[
                            String(seg.order)
                          ] ?? '';
                        const fixedWidthCh = Math.min(
                          12,
                          Math.max(4, seg.hintLength + 1),
                        );

                        return (
                          <span
                            key={`g-${activeText.textIndex}-${seg.order}`}
                            className="inline-flex items-baseline whitespace-nowrap"
                          >
                            <span className="font-medium text-[#111111]">
                              {seg.prefix}
                            </span>
                            <input
                              type="text"
                              autoComplete="off"
                              autoCorrect="off"
                              autoCapitalize="off"
                              spellCheck={false}
                              aria-label={`Text ${activeText.textIndex}, Lỗ ${seg.order}`}
                              data-ctest-gap={`${activeText.textIndex}-${seg.order}`}
                              value={currentVal}
                              onFocus={(e) => {
                                focusedInputRef.current = {
                                  textIndex: activeText.textIndex,
                                  order: seg.order,
                                  el: e.currentTarget,
                                };
                              }}
                              onChange={(e) =>
                                handleGapChange(
                                  activeText.textIndex,
                                  seg.order,
                                  e.target.value,
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  const nextEl =
                                    document.querySelector<HTMLInputElement>(
                                      `input[data-ctest-gap="${activeText.textIndex}-${seg.order + 1}"]`,
                                    );
                                  nextEl?.focus();
                                }
                              }}
                              style={{ width: `${fixedWidthCh}ch` }}
                              className={`inline-block mx-0.5 px-1 py-0 text-[17px] font-mono leading-tight border-b-2 bg-[#EFECE6]/70 focus:bg-[#FFFFFF] focus:outline-none transition-colors ${
                                currentVal.trim()
                                  ? 'border-[#111111] text-[#111111]'
                                  : 'border-[#6E6D68] text-[#111111]'
                              }`}
                            />
                          </span>
                        );
                      })}
                    </div>

                    <div className="relative z-10 shrink-0 px-5 sm:px-7 py-3.5 border-t border-[#111111]/15 bg-[#EFECE6]/60 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={activeText.textIndex <= 1}
                        onClick={() =>
                          switchText(Math.max(1, activeText.textIndex - 1))
                        }
                        className="px-3.5 py-2 border border-[#111111] bg-[#F6F5F0] text-xs font-mono uppercase tracking-wider disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed hover:bg-[#EFECE6]"
                      >
                        ← Trước
                      </button>

                      <button
                        type="button"
                        disabled={activeText.textIndex >= decodedTexts.length}
                        onClick={() =>
                          switchText(
                            Math.min(
                              decodedTexts.length,
                              activeText.textIndex + 1,
                            ),
                          )
                        }
                        className="px-3.5 py-2 border border-[#111111] bg-[#F6F5F0] text-[#111111] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed hover:bg-[#EFECE6] text-xs font-mono uppercase tracking-wider"
                      >
                        Tiếp →
                      </button>
                    </div>
                  </section>
                )}
              </div>

              {/* RIGHT: Control Sidebar (Big Timer, Progress, Text Switcher, Submit) */}
              <aside className="lg:sticky lg:top-18 border border-[#111111] bg-[#EFECE6] p-4 space-y-4">
                {/* Big Countdown Timer */}
                <div
                  className={`border border-[#111111] p-4 text-center ${
                    isCriticalTime
                      ? 'bg-[#A32A15] text-[#F6F5F0] animate-pulse'
                      : isLowTime
                        ? 'bg-amber-100 text-amber-950'
                        : 'bg-[#F6F5F0] text-[#111111]'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono uppercase tracking-widest opacity-70 mb-1">
                    <Clock className="w-3 h-3" />
                    <span>Thời gian còn lại</span>
                  </div>
                  <div className="font-mono text-4xl font-bold tracking-tight tabular-nums leading-none">
                    {formatDuration(remainingSeconds)}
                  </div>
                </div>

                {/* Progress Count */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#5A5955] uppercase text-[10px]">
                      Đã điền
                    </span>
                    <span className="font-semibold tabular-nums">
                      {filledGaps} / {totalGaps}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#F6F5F0] border border-[#111111]/40">
                    <div
                      className="h-full bg-[#111111] transition-all"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Text Switcher */}
                <div className="space-y-1.5 pt-2 border-t border-[#111111]/15">
                  <span className="text-[10px] font-mono uppercase text-[#5A5955] block">
                    Chuyển đoạn
                  </span>
                  <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {decodedTexts.map((t) => {
                      const textAnswers = answers[String(t.textIndex)] ?? {};
                      const filledCount = Object.values(textAnswers).filter(
                        (v) => v.trim().length > 0,
                      ).length;
                      const isComplete = filledCount >= t.gapCount;
                      const active = t.textIndex === activeText?.textIndex;

                      return (
                        <button
                          key={t.textIndex}
                          type="button"
                          onClick={() => switchText(t.textIndex)}
                          className={`px-3 py-2 border border-[#111111] text-xs font-mono uppercase flex items-center justify-between cursor-pointer transition-colors tabular-nums ${
                            active
                              ? 'bg-[#111111] text-[#F6F5F0]'
                              : 'bg-[#F6F5F0] text-[#111111] hover:bg-[#E4E0D8]'
                          }`}
                        >
                          <span>{t.label}</span>
                          <span className="inline-flex items-center gap-1">
                            <span
                              className={
                                active ? 'text-[#D6D4CC]' : 'text-[#6E6D68]'
                              }
                            >
                              {filledCount}/{t.gapCount}
                            </span>
                            {isComplete && (
                              <CheckCircle2
                                className={`w-3.5 h-3.5 ${
                                  active ? 'text-emerald-400' : 'text-emerald-700'
                                }`}
                              />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* German Characters */}
                <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-[#111111]/15">
                  {GERMAN_CHARS.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleInsertGermanChar(ch);
                      }}
                      className="py-1.5 border border-[#111111] bg-[#F6F5F0] hover:bg-[#111111] hover:text-[#F6F5F0] font-mono text-sm font-semibold cursor-pointer transition-colors"
                    >
                      {ch}
                    </button>
                  ))}
                </div>

                {/* Submit Button */}
                <div className="pt-2 border-t border-[#111111]/15">
                  <button
                    type="button"
                    disabled={submitMutation.isPending}
                    onClick={() => {
                      if (filledGaps < totalGaps) {
                        setShowConfirmModal(true);
                      } else {
                        void performSubmit(elapsedSeconds);
                      }
                    }}
                    className="w-full py-3 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] font-mono text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {submitMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>Nộp bài</span>
                  </button>
                </div>
              </aside>
            </div>
          )}
        </main>
      </div>

      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-[#111111]/60 flex items-center justify-center p-4">
          <div className="bg-[#F6F5F0] border-2 border-[#111111] max-w-sm w-full p-5 space-y-4">
            <h3 className="font-editorial text-xl font-semibold">
              Còn {totalGaps - filledGaps} ô chưa điền. Nộp bài?
            </h3>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 border border-[#111111] text-xs font-mono uppercase cursor-pointer hover:bg-[#EFECE6]"
              >
                Làm tiếp
              </button>
              <button
                type="button"
                disabled={submitMutation.isPending}
                onClick={() => void performSubmit(elapsedSeconds)}
                className="px-4 py-2 bg-[#111111] text-[#F6F5F0] text-xs font-mono uppercase cursor-pointer hover:bg-[#2B2B2B]"
              >
                Nộp bài
              </button>
            </div>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}

export default function CtestExamRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6F5F0] flex items-center justify-center p-8">
          <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
        </div>
      }
    >
      <CtestExamRoomContent />
    </Suspense>
  );
}
