/**
 * OWASP Open Redirect protection:
 * Chỉ chấp nhận đường dẫn nội bộ bắt đầu bằng "/" (không bắt đầu bằng "//" hoặc "/auth").
 */
export function getSafeNextUrl(
  raw: string | null | undefined,
  fallback = '/',
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }
  if (trimmed.startsWith('/auth')) {
    return fallback;
  }
  return trimmed;
}

export function buildAuthUrl(
  authPath: '/auth/login' | '/auth/register',
  nextPath?: string | null,
): string {
  const safe = getSafeNextUrl(nextPath, '');
  if (!safe || safe === '/') return authPath;
  return `${authPath}?next=${encodeURIComponent(safe)}`;
}
