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
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Shuffle,
} from 'lucide-react';
import SiteFooter from '../../components/SiteFooter';
import CtestAuthGate from '../../components/ctest/CtestAuthGate';
import CtestResultComparison from '../../components/ctest/CtestResultComparison';
import { useCurrentUser } from '../../hooks/useAuth';
import {
  useCheckPracticeText,
  useStartRandomPractice,
  useSubmitPracticeAttempt,
} from '../../hooks/useCtest';
import {
  decodeExamPayload,
  formatDuration,
  getCtestErrorMessage,
  type ClientExamText,
  type ExamStartResponse,
  type GapCheckResult,
  type PracticeTextCheckResult,
  type SubmitAttemptResponse,
} from '../../types/ctest';

const GERMAN_CHARS = ['ä', 'ö', 'ü', 'ß'];

function PracticeRoomContent() {
  const searchParams = useSearchParams();
  const { data: user, isLoading: authLoading } = useCurrentUser();
  const isLoggedIn = Boolean(user);

  const topicSlug = searchParams?.get('topic') || undefined;
  const minDifficulty = searchParams?.get('minDiff')
    ? Number(searchParams.get('minDiff'))
    : undefined;
  const maxDifficulty = searchParams?.get('maxDiff')
    ? Number(searchParams.get('maxDiff'))
    : undefined;
  const rawCount = Number(searchParams?.get('count') || 2);
  const count: 1 | 2 | 4 = rawCount === 1 || rawCount === 4 ? rawCount : 2;

  const [sessionData, setSessionData] = useState<ExamStartResponse | null>(
    null,
  );
  const [submittedResult, setSubmittedResult] =
    useState<SubmitAttemptResponse | null>(null);
  const [answers, setAnswers] = useState<
    Record<string, Record<string, string>>
  >({});
  const [checkedByText, setCheckedByText] = useState<
    Record<number, PracticeTextCheckResult>
  >({});
  const [activeTextIdx, setActiveTextIdx] = useState<number>(1);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const startedRef = useRef<boolean>(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const focusedInputRef = useRef<{
    textIndex: number;
    order: number;
    el: HTMLInputElement;
  } | null>(null);

  const startMutation = useStartRandomPractice();
  const checkTextMutation = useCheckPracticeText();
  const submitMutation = useSubmitPracticeAttempt();

  const startNewMix = useCallback(async () => {
    setErrorMsg(null);
    setSubmittedResult(null);
    setSessionData(null);
    setAnswers({});
    setCheckedByText({});
    setElapsedSeconds(0);
    setIsPaused(false);
    setActiveTextIdx(1);
    try {
      const res = await startMutation.mutateAsync({
        topicSlug,
        minDifficulty,
        maxDifficulty,
        count,
      });
      setSessionData(res);
    } catch (err) {
      setErrorMsg(
        getCtestErrorMessage(err instanceof Error ? err.message : undefined),
      );
    }
  }, [count, maxDifficulty, minDifficulty, startMutation, topicSlug]);

  useEffect(() => {
    if (!isLoggedIn || startedRef.current) return;
    startedRef.current = true;
    void startNewMix();
  }, [isLoggedIn, startNewMix]);

  const decodedTexts: ClientExamText[] = useMemo(() => {
    if (!sessionData) return [];
    try {
      return decodeExamPayload(sessionData.nonce, sessionData.payload);
    } catch {
      return [];
    }
  }, [sessionData]);

  const totalGaps = useMemo(
    () => decodedTexts.reduce((sum, t) => sum + t.gapCount, 0),
    [decodedTexts],
  );

  const filledGaps = useMemo(() => {
    let filled = 0;
    for (const textMap of Object.values(answers)) {
      for (const val of Object.values(textMap)) {
        if (val.trim().length > 0) filled += 1;
      }
    }
    return filled;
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

  useEffect(() => {
    if (!sessionData || submittedResult || isPaused) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sessionData, submittedResult, isPaused]);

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

  const handleCheckCurrentText = async (textIndex: number) => {
    if (!sessionData || checkTextMutation.isPending) return;
    setErrorMsg(null);
    try {
      const res = await checkTextMutation.mutateAsync({
        practiceId: sessionData.set.id,
        textIndex,
        answers: answers[String(textIndex)] ?? {},
      });
      setCheckedByText((prev) => ({ ...prev, [textIndex]: res }));
    } catch (err) {
      setErrorMsg(
        getCtestErrorMessage(err instanceof Error ? err.message : undefined),
      );
    }
  };

  const handleRetryCurrentText = (textIndex: number) => {
    setCheckedByText((prev) => {
      const next = { ...prev };
      delete next[textIndex];
      return next;
    });
    setAnswers((prev) => ({
      ...prev,
      [String(textIndex)]: {},
    }));
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const performSubmit = async () => {
    if (!sessionData || submitMutation.isPending || submittedResult) return;
    setShowConfirmModal(false);
    setErrorMsg(null);
    try {
      const res = await submitMutation.mutateAsync({
        practiceId: sessionData.set.id,
        durationSeconds: elapsedSeconds,
        answers,
      });
      setSubmittedResult(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMsg(
        getCtestErrorMessage(err instanceof Error ? err.message : undefined),
      );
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

  const activeText =
    decodedTexts.find((t) => t.textIndex === activeTextIdx) ?? decodedTexts[0];
  const activeCheck = activeText
    ? checkedByText[activeText.textIndex]
    : undefined;
  const activeCheckRowMap = useMemo(() => {
    const map = new Map<number, GapCheckResult>();
    if (activeCheck) {
      for (const r of activeCheck.rows) map.set(r.order, r);
    }
    return map;
  }, [activeCheck]);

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
              <span className="font-mono font-semibold uppercase">
                Luyện tập
              </span>
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
          {startMutation.isPending && !sessionData && (
            <div className="h-[580px] border border-[#111111] bg-[#FAF9F5] flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
            </div>
          )}

          {errorMsg && !sessionData && (
            <div className="border border-[#111111] bg-[#FAF2EF] p-6 text-center space-y-3">
              <AlertTriangle className="w-6 h-6 mx-auto text-[#A32A15]" />
              <p className="text-sm text-[#A32A15]">{errorMsg}</p>
              <Link
                href="/ctest"
                className="inline-block px-4 py-2 bg-[#111111] text-[#F6F5F0] text-xs font-mono uppercase tracking-wider"
              >
                Chọn lại bộ lọc
              </Link>
            </div>
          )}

          {submittedResult && (
            <CtestResultComparison
              result={submittedResult}
              onRetryPractice={() => void startNewMix()}
            />
          )}

          {!submittedResult && sessionData && decodedTexts.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-5 items-start">
              {/* LEFT: Fixed-Size Protected Practice Paper */}
              <div className="min-w-0 space-y-3">
                {errorMsg && (
                  <div className="p-3 border border-[#A32A15] bg-[#FAF2EF] text-[#A32A15] text-xs font-mono">
                    {errorMsg}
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
                          {sessionData.watermark} · PRACTICE
                        </span>
                      ))}
                    </div>

                    <div className="relative z-10 shrink-0 px-5 sm:px-7 py-3.5 border-b border-[#111111]/15 bg-[#FAF9F5]/95 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-editorial text-lg sm:text-xl font-semibold text-[#111111]">
                        {activeText.label} · {activeText.topicNameDe}
                      </h2>

                      {activeCheck && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-100 border border-emerald-700/40 text-emerald-950 font-mono text-xs font-semibold tabular-nums">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          <span>
                            Đúng {activeCheck.correctGaps}/
                            {activeCheck.totalGaps} ({activeCheck.scorePercent}
                            %)
                          </span>
                        </span>
                      )}
                    </div>

                    <div
                      ref={scrollRef}
                      className="relative z-10 flex-1 overflow-y-auto px-5 sm:px-7 py-5 text-[17px] sm:text-[18px] leading-[2.45] text-[#111111] whitespace-pre-wrap"
                    >
                      {activeText.segments.map((seg, idx) => {
                        if (seg.type === 'text') {
                          return <span key={`t-${idx}`}>{seg.value}</span>;
                        }

                        const checkedRow = activeCheckRowMap.get(seg.order);

                        if (checkedRow) {
                          if (checkedRow.correct) {
                            return (
                              <span
                                key={`g-${activeText.textIndex}-${seg.order}`}
                                title={checkedRow.word}
                                className="inline-flex items-baseline px-1 mx-0.5 bg-emerald-100 border-b-2 border-emerald-700 text-emerald-950 font-medium"
                              >
                                <span>{checkedRow.prefix}</span>
                                <span className="font-semibold">
                                  {checkedRow.expected}
                                </span>
                              </span>
                            );
                          }
                          return (
                            <span
                              key={`g-${activeText.textIndex}-${seg.order}`}
                              title={checkedRow.word}
                              className="inline-flex items-baseline gap-1 px-1 mx-0.5 bg-[#FAF2EF] border-b-2 border-[#A32A15]"
                            >
                              <span>
                                {checkedRow.prefix}
                                <span className="line-through text-[#A32A15] font-mono text-base">
                                  {checkedRow.given || '___'}
                                </span>
                              </span>
                              <span className="text-emerald-800 font-semibold font-mono text-base">
                                [{checkedRow.expected}]
                              </span>
                            </span>
                          );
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
                              disabled={isPaused}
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

                    <div className="relative z-10 shrink-0 px-5 sm:px-7 py-3.5 border-t border-[#111111]/15 bg-[#EFECE6]/60 flex flex-wrap items-center justify-between gap-2">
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

                      <div className="flex items-center gap-2">
                        {!activeCheck ? (
                          <button
                            type="button"
                            disabled={checkTextMutation.isPending}
                            onClick={() =>
                              void handleCheckCurrentText(activeText.textIndex)
                            }
                            className="px-4 py-2 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {checkTextMutation.isPending ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            )}
                            <span>Kiểm tra</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleRetryCurrentText(activeText.textIndex)
                            }
                            className="px-4 py-2 border border-[#111111] bg-[#F6F5F0] text-[#111111] hover:bg-[#111111] hover:text-[#F6F5F0] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Làm lại</span>
                          </button>
                        )}
                      </div>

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

              {/* RIGHT: Control Sidebar (Big Timer, Progress, Text Switcher, Đổi bài, Submit) */}
              <aside className="lg:sticky lg:top-18 border border-[#111111] bg-[#EFECE6] p-4 space-y-4">
                {/* Big Stopwatch Timer */}
                <div className="border border-[#111111] bg-[#F6F5F0] p-4 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-[#6E6D68] mb-1">
                    <Clock className="w-3 h-3" />
                    <span>Thời gian</span>
                  </div>
                  <div className="font-mono text-4xl font-bold tracking-tight tabular-nums leading-none text-[#111111]">
                    {formatDuration(elapsedSeconds)}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPaused((p) => !p)}
                    className="mt-2.5 px-3 py-1 border border-[#111111]/40 bg-[#EFECE6] hover:bg-[#111111] hover:text-[#F6F5F0] text-[10px] font-mono uppercase inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    {isPaused ? (
                      <>
                        <Play className="w-3 h-3" />
                        <span>Tiếp tục</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3 h-3" />
                        <span>Tạm dừng</span>
                      </>
                    )}
                  </button>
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
                      const checked = checkedByText[t.textIndex];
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
                          {checked ? (
                            <span
                              className={`font-semibold ${
                                active ? 'text-emerald-300' : 'text-emerald-800'
                              }`}
                            >
                              {checked.correctGaps}/{checked.totalGaps}
                            </span>
                          ) : (
                            <span
                              className={
                                active ? 'text-[#D6D4CC]' : 'text-[#6E6D68]'
                              }
                            >
                              {filledCount}/{t.gapCount}
                            </span>
                          )}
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

                {/* Đổi bài & Nộp bài */}
                <div className="space-y-2 pt-2 border-t border-[#111111]/15">
                  <button
                    type="button"
                    disabled={startMutation.isPending}
                    onClick={() => void startNewMix()}
                    className="w-full py-2.5 border border-[#111111] bg-[#F6F5F0] text-[#111111] hover:bg-[#E4E0D8] font-mono text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Đổi bài khác</span>
                  </button>

                  <button
                    type="button"
                    disabled={submitMutation.isPending}
                    onClick={() => {
                      if (filledGaps < totalGaps) {
                        setShowConfirmModal(true);
                      } else {
                        void performSubmit();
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
                onClick={() => void performSubmit()}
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

export default function CtestPracticeRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6F5F0] flex items-center justify-center p-8">
          <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
        </div>
      }
    >
      <PracticeRoomContent />
    </Suspense>
  );
}
