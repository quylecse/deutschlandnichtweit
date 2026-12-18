'use client';

import { BookMarked, Lightbulb, Table2 } from 'lucide-react';
import type {
  ContrastSet,
  TheoryBlock,
  TheoryEntry,
  WordEntry,
} from '../../types/dsh';
import FormattedEditorialText from './FormattedEditorialText';
import { resolveFormulaMeaning } from '../../lib/dshFormulaGloss';

interface Props {
  entry: TheoryEntry;
  index: number;
  sectionTitleVi?: string;
  vocabulary?: WordEntry[];
  patterns?: ContrastSet[];
}

const BLOCK_META = {
  rule: { label: 'Quy tắc', icon: BookMarked },
  table: { label: 'Bảng đối chiếu', icon: Table2 },
  tip: { label: 'Lưu ý', icon: Lightbulb },
} as const;

function renderBlock(
  block: TheoryBlock,
  idx: number,
  vocabulary: WordEntry[],
  patterns: ContrastSet[],
) {
  const meta = BLOCK_META[block.kind];
  const Icon = meta.icon;

  return (
    <section
      key={idx}
      className="border border-[#111111] bg-[#F6F5F0] overflow-hidden"
    >
      {/* Unified Block Header */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#EFECE6] border-b border-[#111111] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className="w-3.5 h-3.5 text-[#111111] shrink-0" />
          <h4 className="font-semibold text-sm text-[#111111] truncate">
            {block.title_vi}
          </h4>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#5A5955] shrink-0">
          {meta.label}
        </span>
      </div>

      {/* Unified Block Body */}
      {block.kind === 'table' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#F6F5F0] border-b border-[#111111]">
                {block.headers.map((h, i) => (
                  <th
                    key={i}
                    className="py-2.5 px-4 font-mono text-[11px] uppercase tracking-wider text-[#5A5955] border-r last:border-r-0 border-[#111111]/20"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/15">
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-[#EFECE6]/50">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2.5 px-4 border-r last:border-r-0 border-[#111111]/15 align-top ${
                        cIdx === 0
                          ? 'font-medium text-[#111111]'
                          : 'text-[#3D3C38]'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-3.5">
          <FormattedEditorialText
            text={block.content_vi}
            className="text-sm text-[#2E2D29]"
          />

          {block.kind === 'rule' && block.formula_de && (() => {
            const lines = block.formula_de
              .split(/\s*·\s*|\s*;\s*/)
              .map((s) => s.trim())
              .filter(Boolean);
            return (
              <div className="px-4 py-3 bg-[#111111] text-[#F6F5F0] text-xs leading-relaxed">
                <ul className="divide-y divide-[#F6F5F0]/15">
                  {lines.map((line, lineIdx) => {
                    const meaning = resolveFormulaMeaning(
                      line,
                      vocabulary,
                      patterns,
                    );
                    return (
                      <li
                        key={lineIdx}
                        className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4"
                      >
                        <div className="flex items-start gap-2.5 font-mono">
                          {lines.length > 1 && (
                            <span className="text-[#8F8D86] shrink-0">
                              {String(lineIdx + 1).padStart(2, '0')}
                            </span>
                          )}
                          <span className="text-[#F6F5F0]">{line}</span>
                        </div>
                        {meaning && (
                          <span className="text-[#C8C5BC] font-sans text-xs sm:text-right pl-6 sm:pl-0">
                            {meaning}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })()}

          {block.examples_de && block.examples_de.length > 0 && (
            <ul className="space-y-1.5 pt-2.5 border-t border-[#111111]/15">
              {block.examples_de.map((ex, i) => (
                <li
                  key={i}
                  className="text-xs sm:text-sm text-[#3D3C38] pl-3 border-l-2 border-[#111111]/40 italic"
                >
                  {ex}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

export default function TheoryBlockView({
  entry,
  index,
  sectionTitleVi,
  vocabulary = [],
  patterns = [],
}: Props) {
  return (
    <article className="border border-[#111111] bg-[#F6F5F0]">
      <div className="bg-[#EFECE6] border-b border-[#111111] px-5 py-4 space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="px-2 py-0.5 bg-[#111111] text-[#F6F5F0] uppercase">
            Lý thuyết {String(index + 1).padStart(2, '0')}
          </span>
          {sectionTitleVi && (
            <span className="text-[#5A5955]">{sectionTitleVi}</span>
          )}
        </div>
        <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#111111] leading-snug">
          {entry.title_de}
        </h3>
        <p className="text-xs text-[#5A5955]">{entry.title_vi}</p>
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        <div className="border-b border-[#111111]/15 pb-4">
          <FormattedEditorialText
            text={entry.summary_vi}
            className="text-sm text-[#2E2D29]"
          />
        </div>

        <div className="space-y-4">
          {entry.blocks.map((block, idx) =>
            renderBlock(block, idx, vocabulary, patterns),
          )}
        </div>
      </div>
    </article>
  );
}
