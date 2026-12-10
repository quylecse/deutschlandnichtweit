'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Eye,
  ListChecks,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  formatDuration,
  type SubmitAttemptResponse,
} from '../../types/ctest';

interface Props {
  result: SubmitAttemptResponse;
  onRetryExam?: () => void;
  onRetryPractice?: () => void;
}

export default function CtestResultComparison({
  result,
  onRetryExam,
  onRetryPractice,
}: Props) {
  const [activeTextIdx, setActiveTextIdx] = useState<number>(
    result.textResults[0]?.textIndex ?? 1,
  );
  const [reviewView, setReviewView] = useState<'inline' | 'mistakes'>('inline');

  const activeText =
    result.textResults.find((t) => t.textIndex === activeTextIdx) ??
    result.textResults[0];

  const { comparison } = result;
  const prev = comparison.previousAttempt;
  const comm = comparison.community;

  const totalMistakes = result.textResults.reduce(
    (sum, t) => sum + t.rows.filter((r) => !r.correct).length,
    0,
  );

  return (
    <div
      className="space-y-6 ctest-protected select-none"
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
    >
      {/* Score & Comparison Strip */}
      <section className="border border-[#111111] bg-[#EFECE6] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#111111]/20">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2 py-0.5 bg-[#111111] text-[#F6F5F0] text-[10px] font-mono uppercase">
                {result.examSetCode}
              </span>
              {result.passed ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-800 text-[#F6F5F0] text-[10px] font-mono uppercase">
                  <CheckCircle2 className="w-3 h-3" />
                  Đạt
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#A32A15] text-[#F6F5F0] text-[10px] font-mono uppercase">
                  <XCircle className="w-3 h-3" />
                  Chưa đạt
                </span>
              )}
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#111111]">
              {result.examSetTitle}
            </h1>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <span className="font-editorial text-4xl font-semibold">
                {result.scorePercent}%
              </span>
              <span className="text-xs font-mono text-[#5A5955] block">
                {result.correctGaps}/{result.totalGaps}
              </span>
            </div>
            <div className="h-10 w-px bg-[#111111]/25" />
            <div className="text-right">
              <span className="font-editorial text-4xl font-semibold">
                {result.germanGrade.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-[#5A5955] inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatDuration(result.durationSeconds)}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Compact Comparison Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="border border-[#111111] bg-[#F6F5F0] p-3.5">
            <span className="text-[10px] font-mono uppercase text-[#6E6D68] block">
              So với ngưỡng {comparison.passThresholdPercent}%
            </span>
            <span
              className={`font-editorial text-2xl font-semibold ${
                comparison.deltaFromPass >= 0
                  ? 'text-emerald-800'
                  : 'text-[#A32A15]'
              }`}
            >
              {comparison.deltaFromPass >= 0 ? '+' : ''}
              {comparison.deltaFromPass}%
            </span>
          </div>

          <div className="border border-[#111111] bg-[#F6F5F0] p-3.5">
            <span className="text-[10px] font-mono uppercase text-[#6E6D68] block">
              So với lần trước
            </span>
            <span
              className={`font-editorial text-2xl font-semibold ${
                prev
                  ? prev.deltaScorePercent >= 0
                    ? 'text-emerald-800'
                    : 'text-[#A32A15]'
                  : 'text-[#111111]'
              }`}
            >
              {prev
                ? `${prev.deltaScorePercent > 0 ? '+' : ''}${prev.deltaScorePercent}%`
                : 'Lần đầu'}
            </span>
          </div>

          <div className="border border-[#111111] bg-[#F6F5F0] p-3.5">
            <span className="text-[10px] font-mono uppercase text-[#6E6D68] block">
              Kỷ lục cá nhân
            </span>
            <div className="flex items-baseline gap-2">
              <span className="font-editorial text-2xl font-semibold">
                {comparison.personalBest.scorePercent}%
              </span>
              {comparison.personalBest.isNewRecord && (
                <span className="px-1.5 py-0.5 bg-[#111111] text-[#F6F5F0] text-[9px] font-mono uppercase">
                  Mới
                </span>
              )}
            </div>
          </div>

          <div className="border border-[#111111] bg-[#F6F5F0] p-3.5">
            <span className="text-[10px] font-mono uppercase text-[#6E6D68] block">
              TB cộng đồng ({comm.totalAttempts})
            </span>
            <span className="font-editorial text-2xl font-semibold">
              {comm.averageScorePercent ?? '—'}%
            </span>
          </div>
        </div>
      </section>

      {/* Answer Comparison */}
      <section className="border border-[#111111] bg-[#F6F5F0] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[#111111]/20">
          <h2 className="font-editorial text-xl font-semibold">
            So sánh đáp án
          </h2>

          <div className="inline-flex border border-[#111111] bg-[#EFECE6]">
            <button
              type="button"
              onClick={() => setReviewView('inline')}
              className={`px-3 py-1.5 text-[11px] font-mono uppercase inline-flex items-center gap-1.5 cursor-pointer ${
                reviewView === 'inline'
                  ? 'bg-[#111111] text-[#F6F5F0]'
                  : 'text-[#111111] hover:bg-[#E4E0D8]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Văn bản</span>
            </button>
            <button
              type="button"
              onClick={() => setReviewView('mistakes')}
              className={`px-3 py-1.5 text-[11px] font-mono uppercase inline-flex items-center gap-1.5 border-l border-[#111111] cursor-pointer ${
                reviewView === 'mistakes'
                  ? 'bg-[#111111] text-[#F6F5F0]'
                  : 'text-[#111111] hover:bg-[#E4E0D8]'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>Lỗi sai ({totalMistakes})</span>
            </button>
          </div>
        </div>

        {/* Text Tabs */}
        <div className="flex flex-wrap gap-2 mb-5">
          {result.textResults.map((t) => {
            const isSelected = t.textIndex === activeText?.textIndex;
            return (
              <button
                key={t.textIndex}
                type="button"
                onClick={() => setActiveTextIdx(t.textIndex)}
                className={`px-3 py-1.5 border border-[#111111] text-xs font-mono uppercase cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#111111] text-[#F6F5F0]'
                    : 'bg-[#EFECE6] text-[#111111] hover:bg-[#E4E0D8]'
                }`}
              >
                {t.label} · {t.correctGaps}/{t.totalGaps} ({t.scorePercent}%)
              </button>
            );
          })}
        </div>

        {activeText && reviewView === 'inline' && (
          <div className="border border-[#111111]/30 bg-[#FAF9F5] p-5 sm:p-6">
            <div className="text-[17px] sm:text-[18px] leading-[2.35] text-[#111111] whitespace-pre-wrap">
              {activeText.segments.map((seg, i) => {
                if (seg.type === 'text') {
                  return <span key={i}>{seg.value}</span>;
                }
                if (seg.correct) {
                  return (
                    <span
                      key={`g-${seg.order}`}
                      title={seg.word}
                      className="inline-flex items-baseline px-1 mx-0.5 bg-emerald-100 border-b-2 border-emerald-700 text-emerald-950 font-medium"
                    >
                      <span>{seg.prefix}</span>
                      <span className="font-semibold">{seg.expected}</span>
                    </span>
                  );
                }
                return (
                  <span
                    key={`g-${seg.order}`}
                    title={seg.word}
                    className="inline-flex items-baseline gap-1 px-1 mx-0.5 bg-[#FAF2EF] border-b-2 border-[#A32A15]"
                  >
                    <span>
                      {seg.prefix}
                      <span className="line-through text-[#A32A15] font-mono text-base">
                        {seg.given || '___'}
                      </span>
                    </span>
                    <span className="text-emerald-800 font-semibold font-mono text-base">
                      [{seg.expected}]
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {activeText && reviewView === 'mistakes' && (
          <div className="overflow-x-auto border border-[#111111]/30">
            {activeText.rows.filter((r) => !r.correct).length === 0 ? (
              <div className="p-8 text-center bg-emerald-50/60 text-emerald-900 font-mono text-xs uppercase">
                Không có lỗi sai
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#EFECE6] border-b border-[#111111] font-mono text-[10px] uppercase text-[#5A5955]">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Gợi ý</th>
                    <th className="py-2.5 px-3">Bạn điền</th>
                    <th className="py-2.5 px-3">Đáp án</th>
                    <th className="py-2.5 px-3">Từ đầy đủ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#111111]/15 font-mono">
                  {activeText.rows
                    .filter((r) => !r.correct)
                    .map((row) => (
                      <tr key={row.order} className="bg-[#FAF9F5]">
                        <td className="py-2 px-3 text-[#6E6D68]">
                          {row.order}
                        </td>
                        <td className="py-2 px-3 font-semibold">
                          {row.prefix}…
                        </td>
                        <td className="py-2 px-3 text-[#A32A15]">
                          {row.given ? (
                            <span className="line-through">{row.given}</span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-2 px-3 text-emerald-800 font-semibold">
                          {row.expected}
                        </td>
                        <td className="py-2 px-3 text-[#111111] font-sans font-medium">
                          {row.word}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/ctest"
          className="px-4 py-2.5 border border-[#111111] bg-[#F6F5F0] text-[#111111] hover:bg-[#EFECE6] text-xs font-mono uppercase tracking-wider"
        >
          ← Kho bộ đề
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          {onRetryPractice && (
            <button
              type="button"
              onClick={onRetryPractice}
              className="px-4 py-2.5 border border-[#111111] bg-[#F6F5F0] text-[#111111] hover:bg-[#EFECE6] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Luyện lại</span>
            </button>
          )}
          {onRetryExam && (
            <button
              type="button"
              onClick={onRetryExam}
              className="px-5 py-2.5 bg-[#111111] text-[#F6F5F0] hover:bg-[#2B2B2B] text-xs font-mono uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Thi lại</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
