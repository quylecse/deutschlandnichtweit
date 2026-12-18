'use client';

interface Props {
  text: string;
  className?: string;
}

type Segment =
  | { type: 'paragraph'; text: string }
  | { type: 'numbered'; intro?: string; items: Array<{ num: string; text: string }> }
  | { type: 'bullets'; intro?: string; items: string[] };

const ABBREV_REGEX = /\b(z\.|B\.|Sg\.|Pl\.|Inf\.|vgl\.|u\.|a\.|usw\.|bzw\.|d\.|h\.|ca\.|Nr\.|Abs\.|S\.)$/i;

/**
 * Tách văn bản thành các câu mà không cắt nhầm các từ viết tắt tiếng Đức (z. B., 3. Sg., Inf., ...).
 */
function splitSentencesSafe(input: string): string[] {
  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if ((ch === '.' || ch === '!' || ch === '?') && i + 1 < input.length && input[i + 1] === ' ') {
      const candidate = input.slice(start, i + 1).trim();
      if (ch === '.' && ABBREV_REGEX.test(candidate)) {
        continue;
      }
      // Không cắt sau số thứ tự dạng "3. Sg."
      if (ch === '.' && /\d\.$/.test(candidate)) {
        continue;
      }
      sentences.push(candidate);
      start = i + 2;
    }
  }

  const tail = input.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences;
}

/**
 * Phân tích một đoạn text dài thành các khối rõ ràng:
 * - Danh sách đánh số nội tuyến: (1) ..., (2) ..., (3) ...
 * - Các ý phân tách bằng dấu chấm phẩy "; "
 */
function parseStructuredText(raw: string): Segment[] {
  const text = (raw ?? '').trim();
  if (!text) return [];

  // 1. Ưu tiên nhận diện mẫu đánh số (1) ... (2) ...
  if (/\(1\)\s+/.test(text) && /\(2\)\s+/.test(text)) {
    const firstIdx = text.search(/\(1\)\s+/);
    const intro = text.slice(0, firstIdx).trim().replace(/[:,]\s*$/, '');
    const rest = text.slice(firstIdx);

    const matches = [...rest.matchAll(/\((\d+)\)\s+/g)];
    const items: Array<{ num: string; text: string }> = [];
    let outro = '';

    for (let i = 0; i < matches.length; i++) {
      const current = matches[i];
      const next = matches[i + 1];
      const num = current[1];
      const contentStart = (current.index ?? 0) + current[0].length;
      const contentEnd = next ? (next.index ?? rest.length) : rest.length;
      let chunk = rest.slice(contentStart, contentEnd).trim();

      if (!next) {
        // Tách câu kết luận phía sau mục cuối cùng (nếu có)
        const subSentences = splitSentencesSafe(chunk);
        if (subSentences.length > 1) {
          chunk = subSentences[0];
          outro = subSentences.slice(1).join(' ').trim();
        }
      }

      chunk = chunk.replace(/[,;]\s*$/, '').trim();
      if (chunk) {
        items.push({ num, text: chunk });
      }
    }

    const segments: Segment[] = [
      { type: 'numbered', intro: intro || undefined, items },
    ];
    if (outro) {
      segments.push(...parseStructuredText(outro));
    }
    return segments;
  }

  // 2. Xử lý các câu có chứa nhiều ý tách bằng "; "
  if (text.includes('; ')) {
    const sentences = splitSentencesSafe(text);
    const segments: Segment[] = [];

    for (const sentence of sentences) {
      if (sentence.includes('; ')) {
        const rawParts = sentence
          .split(/;\s+/)
          .map((p) => p.trim())
          .filter(Boolean);

        if (rawParts.length >= 2) {
          let intro: string | undefined;
          const first = rawParts[0];
          const colonIdx = first.indexOf(': ');
          // Nếu phần đầu có nhãn dẫn nhập ngắn kiểu "Chú ý: ..." hoặc "Công thức: ..."
          if (colonIdx > 0 && colonIdx <= 65 && !first.slice(0, colonIdx).includes('=')) {
            intro = first.slice(0, colonIdx + 1).trim();
            rawParts[0] = first.slice(colonIdx + 2).trim();
          }

          segments.push({
            type: 'bullets',
            intro,
            items: rawParts.filter(Boolean),
          });
          continue;
        }
      }

      segments.push({ type: 'paragraph', text: sentence });
    }

    return segments;
  }

  return [{ type: 'paragraph', text }];
}

export default function FormattedEditorialText({ text, className = '' }: Props) {
  const segments = parseStructuredText(text);

  if (segments.length === 0) return null;

  return (
    <div className={`space-y-2 ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.type === 'paragraph') {
          return (
            <p key={idx} className="leading-relaxed">
              {seg.text}
            </p>
          );
        }

        if (seg.type === 'numbered') {
          return (
            <div key={idx} className="space-y-2">
              {seg.intro && (
                <p className="leading-relaxed">{seg.intro}:</p>
              )}
              <ol className="pl-4 sm:pl-6 space-y-1.5 border-l-2 border-[#111111]/25 ml-1">
                {seg.items.map((item) => (
                  <li
                    key={item.num}
                    className="flex items-start gap-2.5 leading-relaxed"
                  >
                    <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 bg-[#EFECE6] border border-[#111111]/35 text-[#111111] shrink-0 mt-0.5">
                      {item.num}
                    </span>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ol>
            </div>
          );
        }

        // seg.type === 'bullets'
        return (
          <div key={idx} className="space-y-1.5">
            {seg.intro && (
              <p className="font-medium leading-relaxed">{seg.intro}</p>
            )}
            <ul className="pl-4 sm:pl-6 space-y-1.5 border-l-2 border-[#111111]/25 ml-1">
              {seg.items.map((item, bIdx) => (
                <li
                  key={bIdx}
                  className="flex items-start gap-2 leading-relaxed"
                >
                  <span className="font-mono text-xs text-[#5A5955] shrink-0 mt-0.5">
                    —
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
