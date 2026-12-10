import { randomBytes } from 'node:crypto';
import type { ClientSegment, InternalGap } from '../types/ctest.interface.js';

/**
 * Chuẩn hóa đáp án tiếng Đức theo quy chuẩn C-Test:
 * - Không phân biệt hoa/thường
 * - Bỏ khoảng trắng
 * - Chấp nhận ae/oe/ue/ss thay cho ä/ö/ü/ß
 */
export function normalizeGermanAnswer(input: string | null | undefined): string {
  return (input ?? '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss');
}

/**
 * Quy đổi phần trăm đúng sang thang điểm Đức (1.0 - 5.0)
 * Phản ánh thang chấm phổ biến tại các Studienkolleg (60% = 4.0 đạt)
 */
export function calculateGermanGrade(
  scorePercent: number,
  passThresholdPercent = 60,
): number {
  if (scorePercent >= 95) return 1.0;
  if (scorePercent < passThresholdPercent) {
    if (scorePercent >= passThresholdPercent - 10) return 4.3;
    if (scorePercent >= passThresholdPercent - 20) return 4.7;
    return 5.0;
  }

  // Nội suy tuyến tính từ passThresholdPercent -> 4.0 đến 95% -> 1.0
  const span = Math.max(1, 95 - passThresholdPercent);
  const ratio = (95 - scorePercent) / span;
  const raw = 1.0 + ratio * 3.0;
  return Math.round(raw * 10) / 10;
}

/**
 * Tách masked_body ({{1}}, {{2}}...) thành segments an toàn KHÔNG chứa đáp án
 */
export function buildSafeSegments(
  maskedBody: string,
  gaps: InternalGap[],
): ClientSegment[] {
  const out: ClientSegment[] = [];
  const gapMap = new Map<number, InternalGap>();
  for (const g of gaps) {
    gapMap.set(g.order, g);
  }

  const re = /\{\{(\d+)\}\}/g;
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(maskedBody))) {
    if (match.index > last) {
      out.push({ type: 'text', value: maskedBody.slice(last, match.index) });
    }
    const order = Number(match[1]);
    const gap = gapMap.get(order);
    if (gap) {
      out.push({
        type: 'gap',
        order: gap.order,
        prefix: gap.prefix,
        hintLength: Math.min(12, Math.max(2, gap.answer.length)),
      });
    }
    last = match.index + match[0].length;
  }

  if (last < maskedBody.length) {
    out.push({ type: 'text', value: maskedBody.slice(last) });
  }

  return out;
}

/**
 * Mã hóa nhẹ payload đề thi với nonce ngẫu nhiên theo phiên
 * để văn bản tiếng Đức không hiển thị dạng plaintext trong network response.
 */
export function obfuscatePayload(data: unknown): {
  nonce: string;
  payload: string;
} {
  const nonce = randomBytes(12).toString('hex');
  const keyBytes = Buffer.from(nonce, 'utf8');
  const plainBytes = Buffer.from(JSON.stringify(data), 'utf8');
  const out = Buffer.allocUnsafe(plainBytes.length);

  for (let i = 0; i < plainBytes.length; i++) {
    out[i] = plainBytes[i] ^ keyBytes[i % keyBytes.length];
  }

  return {
    nonce,
    payload: out.toString('base64'),
  };
}

/**
 * Tạo chuỗi watermark ẩn danh gắn theo thành viên
 */
export function buildUserWatermark(email: string, userId: string): string {
  const [local = 'member', domain = 'dnw'] = email.split('@');
  const maskedLocal =
    local.length <= 2
      ? `${local[0] ?? '*'}*`
      : `${local.slice(0, 2)}***${local.slice(-1)}`;
  const shortId = userId.replace(/-/g, '').slice(0, 6).toUpperCase();
  return `${maskedLocal}@${domain.split('.')[0]} · #${shortId}`;
}
